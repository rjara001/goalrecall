#!/bin/bash

REGISTRY="$HOME/.ports-registry.json"
PROJECT="goalrecall"

echo "Liberando puertos de Firebase Emulators..."
echo

if [ -f "$REGISTRY" ]; then
  ports=($(python3 -c "
import json, sys
with open('$REGISTRY') as f:
    data = json.load(f)
p = data['projects']['$PROJECT']
for key in ['ui','auth','firestore','functions','storage','hub','logging']:
    print(p['firebase'][key], end=' ')
" 2>/dev/null))
fi

for port in "${ports[@]:-4000 4200 5201 8080 9000 9100 4400}"; do
    echo -n "Puerto $port: "
    pids=$(lsof -i TCP:$port -sTCP:LISTEN -t 2>/dev/null)
    
    if [ -z "$pids" ]; then
        echo "ya está libre."
    else
        echo "Matando PIDs: $pids"
        for pid in $pids; do
            kill -9 $pid 2>/dev/null && echo "  PID $pid killed" || echo "  PID $pid no encontrado"
        done
        echo "Puerto $port liberado."
    fi
done

echo
echo "Puertos de Firebase liberados."
echo "Ya puedes volver a iniciar los emuladores."