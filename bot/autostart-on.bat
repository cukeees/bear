@echo off
rem Starts bear (minimised) every time you log in to Windows.
set "VBS=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\bear.vbs"
> "%VBS%" echo Set s = CreateObject("WScript.Shell")
>> "%VBS%" echo s.CurrentDirectory = "%~dp0"
>> "%VBS%" echo s.Run """%~dp0start-bear.bat""", 7, False
echo.
echo  bear now starts by itself when you log in to Windows (minimised in the taskbar).
echo  To undo it: autostart-off.bat
echo.
pause
