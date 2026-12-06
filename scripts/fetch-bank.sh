#!/usr/bin/env bash
# מוריד את מאגר השאלות הרשמי מ-data.gov.il (CKAN API), בודק שלמות, ומוריד תמונות חדשות.
# נכשל (exit≠0) בכל חריגה – ואז שום דבר לא נשמר. רץ מ-GitHub Actions פעם בחודש.
set -euo pipefail
UA="Mozilla/5.0 (compatible; theory-understanding-bank-updater; +https://github.com/shmueltzvi76/theory-understanding)"
get() { curl -fsSL --retry 4 --retry-delay 8 --max-time 180 -A "$UA" "$@"; }
tmp=$(mktemp -d)

xml_url() { # מזהה dataset → כתובת משאב ה-XML הראשון
  get "https://data.gov.il/api/3/action/package_show?id=$1" \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s).result.resources.find(x=>/xml/i.test(x.format+" "+x.url));if(!r)process.exit(3);console.log(r.url)})'
}
check() { # קובץ, מינימום פריטים
  local n; n=$(grep -o '<item>' "$1" | wc -l)
  local c; c=$(grep -o 'correctAnswer' "$1" | wc -l)
  echo "$1: $n items, $c marked answers"
  [ "$n" -ge "$2" ] && [ "$c" -ge "$2" ] || { echo "integrity check failed for $1"; exit 4; }
}

safe_url() { # רק https לדומיין ממשלתי – לא file:// ולא כתובת שרירותית מתשובת ה-API
  [[ "$1" =~ ^https://([a-z0-9-]+\.)*(gov\.il)/[^[:space:]]*$ ]] || { echo "unexpected resource url: $1"; exit 6; }
  echo "$1"
}
main_url=$(safe_url "$(xml_url tqhe)"); a3_url=$(safe_url "$(xml_url tq_he_a3)")
get --proto '=https' --proto-redir '=https' "$main_url" -o "$tmp/main.xml"; check "$tmp/main.xml" 1500
get --proto '=https' --proto-redir '=https' "$a3_url" -o "$tmp/a3.xml";     check "$tmp/a3.xml" 30
cp "$tmp/main.xml" src-data/TheoryExamHE_DATA.xml
cp "$tmp/a3.xml" src-data/TheoryExamHE_A3_DATA.xml

# תמונות חדשות: מורידים ומקטינים ל-350px כמו הקיימות
for path in $(grep -ohE 'tqpic\.mot\.gov\.il/(A3/)?[0-9]+\.jpg' src-data/*.xml | sed 's#tqpic\.mot\.gov\.il/##; s#\.jpg##' | sort -u); do
  id="${path//\//_}"; f="img/q/tq_pic_${id}.webp"
  [ -f "$f" ] && continue
  if get --proto '=https' --proto-redir '=https' "https://tqpic.mot.gov.il/${path}.jpg" -o "$tmp/$id.jpg"; then
    cwebp -quiet -q 78 -resize 350 0 "$tmp/$id.jpg" -o "$f" && echo "new image $id"
  else echo "image $id unavailable – its question will be skipped"; fi
done
