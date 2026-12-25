// The frame every module plugs into: slash commands, buttons, menus, modals, events, timers and terminal commands.
import { Collection, InteractionType, ApplicationCommandType } from 'discord.js';
import { log } from './log.js';
import { fail } from './util.js';
import { isOwner } from './config.js';
import { dress } from './box.js';

export const B = {
  client: null,
  userInstall: true,          // off when Discord refused to let bear be added to people's own accounts
  commands: new Collection(), // name → { data, run, auto, owner }
  menus: new Collection(),    // context menus
  handlers: { button: [], select: [], modal: [] },
  terminal: new Collection(), // dashboard terminal commands: name → { help, run, owner }
  timers: [],
  modules: [],
  quiet: new Set(),           // messages bear removes itself without a "message deleted" log entry

  groups: new Map(),          // name → { description, subs: Map(sub → { data, run, auto }) } for /fun 8ball, /info user …
  slash(data, run, o = {}) {
    if (o.group) {
      if (!this.groups.has(o.group)) this.groups.set(o.group, { description: o.groupDescription || o.group, subs: new Map() });
      const g = this.groups.get(o.group); if (o.groupDescription) g.description = o.groupDescription;
      g.subs.set(data.name, { data, run, auto: o.auto });
      const json = () => ({ name: o.group, description: g.description, options: [...g.subs.values()].map(x => { const j = x.data.toJSON(); return { type: 1, name: j.name, description: j.description, options: j.options || [] }; }) });
      this.commands.set(o.group, { data: { name: o.group, description: g.description, toJSON: json }, group: g, owner: false });
      return this;
    }
    this.commands.set(data.name, { data, run, auto: o.auto, owner: !!o.owner, anywhere: !!o.anywhere }); return this;
  },
  menu(data, run) { this.menus.set(data.name, { data, run }); return this; },
  button(prefix, fn) { this.handlers.button.push([prefix, fn]); return this; },
  select(prefix, fn) { this.handlers.select.push([prefix, fn]); return this; },
  modal(prefix, fn) { this.handlers.modal.push([prefix, fn]); return this; },
  on(event, fn) {
    this.client.on(event, async (...a) => { try { await fn(...a); } catch (e) { log.error(`[${event}]`, e); } });
    return this;
  },
  every(ms, fn, name = 'timer') {
    const tick = async () => { try { await fn(); } catch (e) { log.error(`[${name}]`, e); } };
    this.timers.push(setInterval(tick, ms));
    setTimeout(tick, 5000 + Math.random() * 5000);
    return this;
  },
  cmd(name, help, run, o = {}) { this.terminal.set(name, { help, run, owner: o.owner !== false }); return this; },

  async dispatch(i) {
    try {
      if (!i.isAutocomplete()) dress(i);
      if (i.isChatInputCommand()) {
        const c = this.commands.get(i.commandName);
        if (!c) return;
        if (c.owner && !isOwner(i.user.id)) return fail(i, 'Only bear\'s owner can use this.');
        if (!c.anywhere && !i.inGuild() && c.data.toJSON().dm_permission !== true) return fail(i, 'Use this in a server.');
        if (c.group) return await c.group.subs.get(i.options.getSubcommand())?.run(i);
        return await c.run(i);
      }
      if (i.isAutocomplete()) {
        const c = this.commands.get(i.commandName);
        const a = c?.group ? c.group.subs.get(i.options.getSubcommand())?.auto : c?.auto;
        if (a) { const choices = await a(i); return i.respond((choices || []).slice(0, 25).map(x => typeof x === 'string' ? { name: x.slice(0, 100), value: x.slice(0, 100) } : { name: String(x.name).slice(0, 100), value: String(x.value).slice(0, 100) })).catch(() => { }); }
        return i.respond([]).catch(() => { });
      }
      if (i.isContextMenuCommand()) { const m = this.menus.get(i.commandName); if (m) return await m.run(i); return; }
      const kind = i.isButton() ? 'button' : i.isAnySelectMenu() ? 'select' : i.type === InteractionType.ModalSubmit ? 'modal' : null;
      if (!kind) return;
      const [prefix, ...args] = i.customId.split(':');
      for (const [p, fn] of this.handlers[kind]) if (p === prefix) return await fn(i, ...args);
    } catch (e) {
      log.error(`[interaction ${i.commandName || i.customId || i.type}]`, e);
      await fail(i, 'Something went wrong there. It\'s been logged.').catch(() => { });
    }
  },

  // everything that gets sent to Discord as commands
  commandJSON() {
    // guild-only unless a command allows DMs; installed to servers. "anywhere" commands (/np) can also be added to your own
    // Discord account: then they work in every server, in DMs and in group chats, also where bear isn't a member
    const fix = (j, anywhere) => { j.contexts = anywhere ? [0, 1, 2] : j.dm_permission === true ? [0, 1] : [0]; j.integration_types = anywhere && this.userInstall ? [0, 1] : [0]; delete j.dm_permission; return j; };
    return [...this.commands.values()].map(c => fix(structuredClone(c.data.toJSON()), c.anywhere)).concat([...this.menus.values()].map(m => fix(m.data.toJSON(), false)));
  },
};
export { ApplicationCommandType };
