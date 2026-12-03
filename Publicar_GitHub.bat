@echo off
setlocal
cd /d "%~dp0"

echo ==================================================
echo   Pokemon Arena - Publicar Alteracoes no GitHub
echo ==================================================
echo.

git status -s
echo.

for /f "delims=" %%i in ('git status --porcelain') do set HAS_CHANGES=1
if not defined HAS_CHANGES (
    echo Nenhuma alteracao pendente para comitar.
    echo.
    pause
    exit /b 0
)

set "COMMIT_MSG="
set /p COMMIT_MSG=Digite o nome do commit (Enter = Atualiza mapas e ajustes): 
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=Atualiza mapas e ajustes"

echo.
echo [1/3] Adicionando arquivos (git add -A)...
git add -A
if errorlevel 1 goto :erro

echo [2/3] Criando commit: "%COMMIT_MSG%"
git commit -m "%COMMIT_MSG%"
if errorlevel 1 goto :erro

echo [3/3] Enviando para o GitHub (git push)...
git push
if errorlevel 1 goto :erro

echo.
echo ==================================================
echo   SUCESSO! Site sera atualizado em ~1-2 minutos:
echo   https://wallacegx.github.io/PokemonArena/
echo ==================================================
echo.
pause
exit /b 0

:erro
echo.
echo ==================================================
echo   ERRO ao enviar para o GitHub. Veja a mensagem acima.
echo ==================================================
echo.
pause
exit /b 1
