@echo off
setlocal
cd /d "%~dp0"
node.exe packages\cli\index.mjs %*
exit /b %errorlevel%
