#!/usr/bin/env bash
set -eu
# Retira somente uma cópia verificada da entrega. O conteúdo permanece ao lado
# dela com a extensão .guardado. Não mexe no aparelho nem no progresso do app.
[ "$#" = 1 ] || { echo 'Uso: ROLLBACK.sh caminho-da-entrega'; exit 2; }
f=$1
case "${f##*/}" in
  Palavra-que-Encaixa.html) want=0e6e73ab132eaafef9572f24331dd5c472fddb3478e10a17edadd56110e7faa6 ;;
  Palavra-que-Encaixa.apk) want=70a42f1b3820a1af13591c6f4ea53e5331c4692505aad4f9c3a69c083fc0cc92 ;;
  *) echo 'Nome inesperado'; exit 2 ;;
esac
[ -f "$f" ] && [ ! -L "$f" ] && [ ! -e "$f.guardado" ] && [ ! -L "$f.guardado" ] || { echo 'Caminho indisponível'; exit 2; }
hash=$(sha256sum -- "$f"); hash=${hash%% *}
[ "$hash" = "$want" ] || { echo 'Arquivo diferente da versão verificada'; exit 2; }
mv -- "$f" "$f.guardado"
[ ! -e "$f" ] && [ -f "$f.guardado" ]
echo 'RESTAURADO: entrega ausente; cópia preservada em .guardado'
