"""ipa4.json -> ipa4fix.json: rare wrong readings replaced by the right one, odd tokens spelled out."""
import json,re
V={}
def F(w,good,*bad):V.setdefault(w,{}).update({b:good for b in bad})
F('רכב','ʁˈeχev','ʁaχˈev','ʁeχˈev');F('הרכב','haʁˈeχev','heʁkˈev','haʁχˈev','heʁχˈev');F('לרכב','leʁˈeχev','leʁkˈov','leʁeχˈev')
F('מספר','mispˈaʁ','misapˈaʁ','mispˈeʁ');F('מהירות','mehiʁˈut','mehiʁˈot');F('נתיב','natˈiv','netˈiv');F('בכל','beχˈol','bekˈol');F('מקום','makˈom','mekˈom')
F('לעצור','laʔatsˈoʁ','laʔatsˈuʁ');F('מוכר','mukˈaʁ','muχˈaʁ','muχˈeʁ','moχˈeʁ');F('מעבר','maʔavˈaʁ','meʔavˈaʁ');F('בלם','bˈelem','bˈalam');F('מימין','mijamˈin','mimˈin')
F('תנאי','tnˈaj','tnaʔˈej','tanˈaj');F('בתמרור','betamʁˈuʁ','betimʁˈuʁ');F('ברישיון','beʁiʃajˈon','beʁiʃjˈon');F('מתיר','matˈiʁ','metˈiʁ');F('מראה','maʁʔˈa','maʁʔˈa')
F('עצור','ʔatsˈoʁ','ʔatsˈuʁ');F('נהג','nahˈaɡ','nˈahaɡ');F('לנתיב','lanatˈiv','lenetˈiv');F('לראות','liʁʔˈot','liʁʔˈut','leʁeʔˈut');F('אחראי','ʔaχʁˈaj','ʔaχʁaʔˈi','ʔaχʁˈa')
F('ימינה','jamˈina','jemˈina');F('מאטים','meʔitˈim','meʔatˈim','meʔetˈim');F('בלמים','blamˈim','balamˈim');F('הבלמים','hablamˈim','habalamˈim');F('סימון','simˈun','simˈon');F('הסימון','hasimˈun','hasimˈon')
F('קטן','katˈan','katˈen');F('במהירות','bimehiʁˈut','bemehiʁˈut');F('היתר','hetˈeʁ','hatˈeʁ','hajˈeteʁ');F('במקום','bimkˈom','bemakˈom','bimakˈom');F('בנתיב','banatˈiv','benetˈiv');F('הרגל','haʁˈeɡel','heʁɡˈel')
F('צורך','tsˈoʁeχ','tsoʁˈeχ');F('האטה','heʔatˈa','haʔatˈa');F('האצה','heʔatsˈa','haʔatsˈa');F('שם','ʃˈam','sˈam');F('נוחות','noχˈut','noχˈot');F('הסמל','hasˈemel','hasˈamel','hasamˈal');F('שלט','ʃˈelet','ʃalˈat');F('השלט','haʃˈelet','haʃalˈet')
F('שגוי','ʃaɡˈuj','ʃeɡˈuj');F('לנסיעה','linsiʔˈa','lenesiʔˈa','linesiʔˈa');F('פרסה','paʁsˈa','pˈaʁsa');F('לחצות','laχatsˈot','laχtsˈot');F('שעות','ʃaʔˈot','ʃʔˈot');F('מבלבל','mevalbˈel','mebalbˈel');F('מוכרת','mukˈeʁet','muχˈeʁet');F('קודם','kˈodem','kodˈem')
F('משנה','meʃanˈe','meʃanˈa');F('משטח','miʃtˈaχ','miʃˈetaχ');F('התנאי','hatnˈaj','hatanˈaj');F('ורכב','veʁˈeχev','veʁˈaχev','veʁeχˈev');F('עובר','ʔovˈeʁ','ʔuvˈaʁ');F('לתמרור','letamʁˈuʁ','letimʁˈuʁ');F('בכלל','biχlˈal','beχlˈal','baχlˈal');F('בזהירות','bizehiʁˈut','bezehiʁˈut')
F('נהגים','nehaɡˈim','nahaɡˈim');F('לנהגים','lanehaɡˈim','lanahaɡˈim','lenahaɡˈim');F('שלפנים','ʃelefanˈim','ʃelifnˈim','ʃelefnˈim');F('לפנים','lefanˈim','lefnˈim','lepanˈim','lifnˈim');F('לפנות','lifnˈot','lefanˈot');F('מרווח','miʁvˈaχ','meʁvˈaχ')
F('לטרקטור','latʁˈaktoʁ','letʁˈaktoʁ','leʁˈaktoʁ');F('זהה','zehˈe','zehˈa');F('הקדימה','hakdimˈa','hakadˈima');F('מתקן','mitkˈan','mitakˈen');F('החלקה','haχlakˈa','haχelkˈa');F('בולמים','bolmˈim','bolamˈim');F('הסדר','hasˈedeʁ','hesˈedeʁ');F('החלפת','haχlafˈat','haχlˈafat')
F('גובה','ɡˈova','ɡovˈe');F('מורשה','muʁʃˈe','muʁʃˈa');F('פגוש','paɡˈoʃ','paɡˈuʃ');F('חגורה','χaɡoʁˈa','χaɡuʁˈa');F('החגורה','haχaɡoʁˈa','haχaɡuʁˈa');F('נראות','niʁʔˈut','niʁʔˈot');F('לשול','laʃˈul','leʃˈul','leʃˈol','laʃˈol');F('לחנות','laχanˈot','laχnˈot');F('פטור','ptˈoʁ','ptˈoʁ')
F('עייפות','ʔajefˈut','ʔajefˈot');F('מסכן','mesakˈen','misakˈen','miskˈen');F('מסנוור','mesanvˈeʁ','misinvˈeʁ');F('מוסך','musˈaχ','mosˈaχ');F('למה','lˈama','lemˈa');F('סרני','saʁnˈej','saʁanˈi','saʁnˈi','sʁanˈi');F('מצמד','matsmˈed','mitsˈemed');F('שמונה','ʃmonˈe','ʃmˈone');F('כחוק','kaχˈok','keχˈok')
F('מזהה','mezahˈe','mezahˈa');F('המתנה','hamtanˈa','hamatanˈa');F('הגה','hˈeɡe','haɡˈe');F('הוריה','hoʁˈeha','hoʁˈe');F('הנעקף','haneʔekˈaf','haneʔakˈaf');F('מגבים','maɡavˈim','meɡabˈim');F('המוכר','hamukˈaʁ','hamoχˈeʁ');F('מגינה','meɡinˈa','miɡinˈa');F('שולט','ʃolˈet','ʃulˈat')
F('חוצה','χotsˈe','χutsˈa');F('משתנה','miʃtanˈe','miʃtanˈa');F('התוקף','hatˈokef','hatokˈef');F('קלות','kalˈot','kalˈut');F('היצרות','hitsaʁˈut','hitsʁˈut','hajatsʁˈut','hetsʁˈut');F('הבהוב','hivhˈuv','havhˈuv');F('כוונון','kivnˈun','kivanˈon','kivnˈon','kavanˈon');F('שווה','ʃavˈe','ʃavˈa');F('מכוונת','meχuvˈenet','meχavˈenet')
F('נכה','naχˈe','neχˈe');F('מגלה','meɡalˈe','meɡalˈa');F('ושם','veʃˈam','veʃˈem');F('לבלמים','lablamˈim','labalamˈim');F('גדלה','ɡdelˈa','ɡdlˈa');F('מלווה','melavˈe','meluvˈe');F('ייעודי','jiʔudˈi','jeʔudˈi');F('לכלי','liχlˈi','laklˈi','leχlˈej');F('נווטן','navtˈan','nevtˈan');F('ובכל','uveχˈol','vebeχˈol');F('נתיבי','netivˈej','netivˈi')
F('לרכוש','liʁkˈoʃ','laʁeχˈuʃ','leʁeχˈuʃ');F('הספק','hespˈek','hasafˈek','hasfˈek');F('ומהירה','umehiʁˈa','vemehiʁˈa');F('למנוע','limnˈoa');F('מאותת','meʔotˈet');F('אטית','ʔitˈit','ʔatˈit');F('בלימה','blimˈa','balimˈa')

for l in """שלך ʃelχˈa ʃelˈaχ|הרכב haʁˈeχev heʁˈekev|עם ʔˈim ʔˈam|מספר mispˈaʁ misapˈeʁ|קדימה kdimˈa kdˈima|עד ʔˈad ʔˈed|רישיון ʁiʃajˈon ʁiʃjˈon|מעבר maʔavˈaʁ meʔevˈaʁ meʔavˈeʁ|מי mˈi mˈej|שמאלה smˈola smˈela|מסמן mesamˈen mesmˈan|פרטי pʁatˈi piʁtˈej|מימין mijamˈin mijmˈin|מנועי menoʔˈi manoʔˈi|המספר hamispˈaʁ hamispˈeʁ|סמל sˈemel samˈal sˈamel|מדי midˈaj midˈej|זהירות zehiʁˈut zehiʁˈot|פועל poʔˈel pˈoʔel|שמן ʃˈemen ʃamˈen ʃˈamen|שלט ʃˈelet ʃelˈet|הבלם habˈelem habalˈam|מהר mahˈeʁ mehˈeʁ|מכל mikˈol miχˈol|מרכב meʁkˈav meʁχˈev meʁχˈav|החלקה haχlakˈa haχelakˈa haχalakˈa|מרווח miʁvˈaχ meʁuvˈaχ|פרט pʁˈat pʁˈet pˈeʁet|אמצעי ʔemtsaʔˈi ʔemtsaʔˈij|המרבית hameʁabˈit hamaʁbˈit|שדה sdˈe sadˈe|קצין katsˈin ktsˈin|מתקן mitkˈan metakˈen|מסכנת mesakˈenet misakanˈat|מנתיב minatˈiv minetˈiv|הסדר hasˈedeʁ hasdˈeʁ|המשך hemʃˈeχ hamʃˈeχ hamˈeʃeχ|עזר ʔˈezeʁ ʔazˈaʁ|מתאר metaʔˈeʁ mitaʔˈeʁ|חסר χasˈeʁ χasˈaʁ|החלק haχˈelek haχalˈak|מונע monˈea munˈa|הרכבים haʁeχavˈim heʁχevˈim|אל ʔˈel ʔˈal|יציבות jatsivˈut jetsivˈut jetsivˈot|ומעלה vamˈaʔla vemˈaʔla vemaʔalˈe|החלפת haχlafˈat heχlˈaft|הוריה hoʁˈeha hoʁjˈa hoʁejˈaha|נכה naχˈe naχˈa|מורה moʁˈe moʁˈa|הגה hˈeɡe heɡˈe|מכסה meχasˈe miχsˈa|מתירה matiʁˈa metiʁˈa|הכוונה hakavanˈa hakvanˈa haχvanˈa|תקינות tkinˈut tkinˈot|צדי tsidˈej tsadˈi|מסיע masˈia mesˈia|שמסיע ʃemasˈia ʃemesˈia|תקנה takanˈa tiknˈe|מפנים mafnˈim mefanˈim mafanˈim mipnˈim|חציית χatsijˈat χatsajˈat|ומהירות umehiʁˈut vemehiʁˈot vemehiʁˈut|משלבים meʃalvˈim miʃlavˈim|מוכרים mukaʁˈim moχʁˈim|המלווה hamelavˈe hamelvˈe hameluvˈe|פטורים ptuʁˈim ptoʁˈim|עבור ʔavˈuʁ ʔavˈoʁ|סביב savˈiv svˈiv|נכונות neχonˈot neχonˈut|מצמצם metsamtsˈem mitsamtsˈam|מספקת mesapˈeket maspˈeket mespˈeket|מחלף meχlˈaf maχlˈaf|מונעים monʔˈim monaʔˈim|מולך mulχˈa mulˈeχ|מגבלת miɡbalˈat miɡbˈalet miɡbalˈet miɡbelˈat|חגורת χaɡoʁˈat χaɡuʁˈat|ובלימה uvlimˈa veblimˈa ublimˈa vevlimˈa|השול haʃˈul haʃˈol|המסוכן hamesukˈan hamsukˈan|שבוע ʃavˈua ʃvˈua|מרבי meʁabˈi meʁˈabi|מחווני maχvanˈej meχvanˈej|המקומות hamekomˈot hamkomˈot|המאט hameʔˈet hamˈat hameʔˈat hamaʔˈat|קורה koʁˈe koʁˈa|סרני saʁnˈej sʁnˈi|מבשר mevasˈeʁ mibasˈaʁ|חקלאי χaklaʔˈi χaklˈa|חזרה χazaʁˈa χazʁˈa|המונה hamonˈe hamonˈa|שפונה ʃeponˈe ʃepunˈe|שמונע ʃemonˈea ʃemunˈa|שלב ʃalˈav ʃlˈav|משלב meʃalˈev miʃalˈav|מחכה meχakˈe meχakˈa|ובמהירות uvimehiʁˈut vevimehiʁˈut|ובזמן uvizmˈan vevizmˈan vebizmˈan|התקנה hatkanˈa hatakanˈa|הקשר hakˈeʃeʁ hakʃˈeʁ|שמאלי smalˈi smolˈi|סלול salˈul slˈul|סיבובי sivuvˈej sivuvˈi|מאטה meʔitˈa meʔetˈa meʔatˈa|זמזם zamzˈam zamzˈem|ותמרור vetamʁˈuʁ vetimʁˈuʁ|ומסכן umesakˈen vemesakˈen vemisakˈen vemiskˈen|התקן hetkˈen hatˈeken hatkˈen|הפסקה hafsakˈa hapiskˈa hapskˈa|העמדה haʔamadˈa haʔemdˈa|ניקיון nikajˈon nikjˈon|נועל noʔˈel noʔˈal|מפרקי mifʁakˈi mipʁkˈi mifʁkˈi|מפנה mafnˈe mefanˈe mefanˈa|מסיח masˈiaχ mesˈiaχ|ממילא mimˈela mimelˈa|טובין tuvˈin tovˈin|הפנים hapanˈim hapnˈim|הסמכה hasmaχˈa hasmχˈa|הסבר hesbˈeʁ hasbˈeʁ|האחראי haʔaχʁˈaj haʔaχʁˈa haʔaχʁaʔˈi|תקרה tikʁˈa tikʁˈe|תדירות tadiʁˈut tediʁˈut|שמורה ʃmuʁˈa ʃemoʁˈe|שולי ʃulˈej ʃulˈi|רצון ʁatsˈon ʁetsˈon|צופר tsofˈaʁ tsˈofaʁ|פנה pnˈe panˈe|מקשה makʃˈe makʃˈa|מקנה maknˈe maknˈa|מפרק mifʁˈak mefaʁˈek|מטעה matʔˈe matʔˈa|מגבה meɡabˈe meɡbˈe|חצים χitsˈim χetsˈim χatsˈim|ומכוון umeχuvˈan vemeχuvˈan|ולרכב velaʁˈeχev veleʁˈeχev|ולחצות velaχatsˈot velaχtsˈot|ובדיקה uvdikˈa vebdikˈa vevdikˈa|המכלית hameχalˈit hamaχalˈit hamiχalˈit|די dˈaj dˈej|שקודם ʃekˈodem ʃekodˈem|שאחראי ʃeʔaχʁˈaj ʃeʔaχʁˈa|ריבועים ʁibuʔˈim ʁibujˈim|קמץ kˈamets kamˈets|מרכזי meʁkazˈi meʁkazˈej|מקדם mekadˈem mikˈedem|מעובה meʔubˈe meʔubˈa|מסוף masˈof misˈof|מניחים maniχˈim meniχˈim|מנהיגה minehiɡˈa manhiɡˈa|ממקום mimakˈom mimkˈom|מהמגבה mehamaɡbˈa mehamaɡvˈa mehamaɡvˈe|ונהגים venehaɡˈim venahaɡˈim|ומנוחה umenuχˈa vemenuχˈa|ובמרווח uvemiʁvˈaχ ubemiʁvˈaχ|ובלמים uvlamˈim veblamˈim|ובדרך uvadˈeʁeχ vebedˈeʁeχ|הספר hasˈefeʁ hasfˈaʁ|הסנקציה hasˈanktsja hasˈanktsija|הנכה hanaχˈe haneχˈe|המתנע hamatnˈea hamitnˈea hametanˈea hamatanˈea|המתאר hamitʔˈaʁ hametaʔˈeʁ|המטרים hamˈetʁim hamˈatʁim|הגרור haɡʁˈuʁ haɡeʁˈuʁ|האצות heʔatsˈot haʔatsˈot""".split('|'):
    z=l.split(' ');F(z[0],z[1],*z[2:])

for l in """מברז mavʁˈez mibˈeʁez|ולמאט ulameʔˈet velemaʔˈet|שמאטה ʃemeʔitˈa ʃemeʔatˈa|מכלית meχalˈit maχalˈit|בולטות boltˈot boltˈut|ורטוב veʁatˈuv veʁatˈov|נענתה neʔentˈa naʔantˈa|המרביות hameʁabijˈot hameʁavijˈot|ממכלי mimeχalˈej mimiχalˈej|מסעה masʔˈa masaʔˈa|עקוב ʔakˈov ʔakˈuv""".split('|'):
    z=l.split(' ');F(z[0],z[1],*z[2:])
F('המדחס','hamadχˈas','hamadχˈes');F('מדחס','midχˈas','madχˈes','midχˈes')
SYM={'v':'vˈi','m':'ˈem','g':'dʒˈi','h':'ˈejtʃ','r':'ˈaʁ','d':'dˈi','t':'tˈi','μ':'mjˈu','tanθ':'tˈanɡens tˈeta','retarder':'ʁitˈaʁdeʁ','fade':'fˈejd','gridlock':'ɡʁˈidlok','AdBlue':'ʔˈad blˈu','Get':'ɡˈet','Out':'ʔˈaut','And':'ʔˈend','Look':'lˈuk','off-tracking':'ʔˈof tʁˈekinɡ','Anti-lock':'ʔˈanti lˈok','Braking':'bʁˈejkinɡ','System':'sˈistem'}
def math(t):
    t=t.replace('12א1','12, אָלֶף, 1');t=re.sub(r'(\d)xx',lambda m:f'סדרת {m[1]}00',t);t=re.sub(r'(\d)V\b',r'\1 וולט',t);t=re.sub(r'(\d)g\b',r'\1 g',t);t=t.replace('חציmv²','חצי m v²').replace('חציg','חצי g')
    t=t.replace('תלויה ב- v²','תלויה בריבוע המהירות').replace('כש, אַר','כאשר אַר').replace(' ו, אֶל',', וכן אֶל').replace('טִיי /2h','t חלקי 2 h').replace('v²/אַר','v² חלקי אַר')
    t=re.sub(r'v² ?/, ?',"v² חלקי ",t);t=re.sub(r'v² ?/ ?',"v² חלקי ",t).replace('²',' בריבוע').replace('√',' שורש ').replace('−',' פחות ').replace('×',' כפול ').replace('∝',' תלוי לפי ').replace('≈',' בערך ').replace('≠',' זה לא ').replace('>',', ואז ')
    t=re.sub(r' ?\+ ?',' ועוד ',t).replace(' = ',', ').replace('/',' ');t=re.sub(r'תשכ"א-1961','תשכא, 1961',t)
    return re.sub(r'\s+([,.])',r'\1',re.sub(r'\s+',' ',t)).strip().rstrip(',')
P=re.compile(r'^([^\wʔʃχʁɡˈ]*)(.*?)([,.?!;:]*)$')
MON=['','בינואר','בפברואר','במרס','באפריל','במאי','ביוני','ביולי','באוגוסט','בספטמבר','באוקטובר','בנובמבר','בדצמבר']
NM=dict(zip('אבגדהוזחט',['אָלֶף','בֵּית','גִּימֶל','דָּלֶת','הֵא','וָו','זַיִן','חֵית','טֵית']))
def odd(t):
    t=re.sub(r'(\d{1,2})\.(\d{1,2})\.(\d{4})',lambda m:f'{m[1]} {MON[int(m[2])]} {m[3]}',t);t=re.sub(r'(\d)x(\d)',r'\1 על \2',t);t=re.sub(r'(\d)\+',r'\1 פלוס',t)
    while re.search(r'\d-\d+-?\d*',t) and re.search(r'\d+-\d+',t):t=re.sub(r'(\d)-(\d)',r'\1, \2',t)
    t=re.sub(r'(\d)(?=[א-ת]\u05b8?[\u05b0-\u05c7]*[א-ת])',r'\1 ',t);t=re.sub(r'(\d+)([אבגדהוזחט])(?![א-ת\u05b0-\u05c7])',lambda m:m[1]+' '+NM[m[2]],t);t=re.sub(r'(?<![א-ת\u05b0-\u05c7])([אבגדהוזחט])(\d)',lambda m:NM[m[1]]+' '+m[2],t)
    return t.replace('/',' ')
if __name__=='__main__':
    D=json.load(open('ipa4.json'));L=None;O={};ch=0;bad=[]
    import hy;hy.D.update(SYM)
    scr={t for t,v in json.load(open('texts.json'))['deep'].items() if v[1]=='scr'}
    for t,(x,ws) in D.items():
        if t in scr and re.search(r'[A-Za-zμθ=+×²≈≠∝√−>/]|\dא\d',t):
            t0=t;x=None
        if not x:
            from ipa4 import full
            from lex import Lex
            L=L or Lex()
            try:x,ws=full(L,odd(math(t) if t in scr else t))
            except Exception as e:bad.append((t,str(e)));continue
        for w,y in ws:
            m=P.match(y);g=V.get(w,{}).get(m[2])
            if g and g!=m[2]:x=re.sub(r'(?<![^\s])'+re.escape(y)+r'(?!\S)',m[1]+g+m[3],x,count=1);ch+=1
        x=re.sub(r' \+ ',' veʔˈod ',re.sub('[”“"]','',x));x=re.sub(r',? = ',', ',x);x=re.sub(r'mˈi-$','mi',x.replace('i- ','i ').replace('n- ','n ').replace(';',','));O[t]=re.sub(r'(?<=\S)-(?=\s|$)','',x)
    json.dump(O,open('ipa4fix.json','w'),ensure_ascii=False);print(len(O),'word fixes',ch,'unreadable',len(bad),bad[:40])
    print('odd signs',[ (t,x) for t,x in O.items() if re.search(r"[^\sa-zʔʃχʁɡʒˈ,.?!:]",x)][:15])
