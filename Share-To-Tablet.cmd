@echo off
title Starfighter on the tablet (private link)
cd /d "%~dp0"
python -B tools\share-to-tablet.py --private-link
pause
