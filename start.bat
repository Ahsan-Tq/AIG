@echo off
cd /d "%~dp0"
for %%V in (3.12 3.13 3.11) do (
  py -%%V -c "" >nul 2>nul && (
    py -%%V start.py
    goto done
  )
)
python start.py
:done
pause
