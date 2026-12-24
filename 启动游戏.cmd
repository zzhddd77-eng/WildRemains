@echo off
setlocal
set "GAME=%~dp0dist\index.html"
if not exist "%GAME%" (
  echo Missing dist\index.html. Extract the entire WildRemains folder and try again.
  pause
  exit /b 1
)
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%GAME%"
  exit /b 0
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%GAME%"
  exit /b 0
)
start "" "%GAME%"
