#!/bin/sh
# Rifà la locandina: inserisce il QR, stampa il PDF A4 e l'anteprima.
cd "$(dirname "$0")"
python -c "t=open('locandina.tpl.html',encoding='utf-8').read(); q=open('qr.svg',encoding='utf-8').read(); open('locandina.html','w',encoding='utf-8').write(t.replace('{{QR}}', q))"
C="/c/Program Files/Google/Chrome/Application/chrome.exe"; D="$(cygpath -w "$PWD")"; U="file:///$(cygpath -m "$PWD")/locandina.html"
"$C" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="$D\\locandina.pdf" "$U" 2>/dev/null
"$C" --headless=new --disable-gpu --hide-scrollbars --window-size=794,1123 --force-device-scale-factor=1.5 --screenshot="$D\\anteprima.png" "$U" 2>/dev/null
python -c "import re; d=open('locandina.pdf','rb').read(); print('pagine:', len(re.findall(rb'/Type\s*/Page[^s]', d)))"
