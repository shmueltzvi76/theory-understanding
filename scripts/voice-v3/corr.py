"""Corrections found by the consistency scan: word-level overrides on top of the G2P."""
import re
W={'נוהג':'nohˈeɡ','הנוהג':'hanohˈeɡ','לנוהג':'lanohˈeɡ','האט':'haʔˈet','והאט':'vehaʔˈet','יאט':'jaʔˈet','ויאט':'vejaʔˈet','תאט':'taʔˈet','מאט':'meʔˈet','צפור':'tsfˈoʁ','וצפור':'vetsfˈoʁ','הגבר':'haɡbˈeʁ','והגבר':'vehaɡbˈeʁ','הפנייה':'hapnijˈa','אטי':'ʔitˈi','מלפנים':'milfanˈim','קצה':'ktsˈe','לקצה':'liktsˈe','בקצה':'biktsˈe','רכבו':'ʁiχbˈo','ברכבו':'beʁiχbˈo','גרור':'ɡʁˈuʁ','תקלה':'takalˈa','מימינו':'miminˈo','מימינך':'miminχˈa','משמאלך':'mismolχˈa','משכרים':'meʃakʁˈim','מטענו':'mitʔanˈo','היכון':'hikˈon','והיכון':'vehikˈon','המתן':'hamtˈen','והמתן':'vehamtˈen','האץ':'haʔˈets','מטפה':'matpˈe','המטפה':'hamatpˈe','השמשה':'haʃimʃˈa','נורה':'nuʁˈa','הנורה':'hanuʁˈa','נורית':'nuʁˈit','הנורית':'hanuʁˈit','נורת':'nuʁˈat','נורות':'nuʁˈot','הנורות':'hanuʁˈot','מחזירי':'maχziʁˈej','מחזיר':'maχzˈiʁ','מתג':'mˈeteɡ','מגביה':'maɡbˈiha','כלשהי':'kolʃehˈi','כלשהו':'kolʃehˈu','והיצמד':'vehitsamˈed','והקפד':'vehakpˈed','תמרור':'tamʁˈuʁ','התמרור':'hatamʁˈuʁ','נסיעתך':'nesiʔatχˈa','כיצד':'kejtsˈad','הדלק':'hadˈelek','כן':'kˈen','חייב':'χajˈav','רוחבו':'ʁoχbˈo','רחבו':'ʁoχbˈo','ורוחבו':'veʁoχbˈo','שרוחבו':'ʃeʁoχbˈo','שרחבו':'ʃeʁoχbˈo','בהתקרבך':'behitkaʁvχˈa','ובתנאי':'uvitnˈaj','התחלת':'hatχalˈat'}
def fix(w,x,prev,i):
    if w in W:return W[w]
    if w=='קדימה' and prev in('זכות','הזכות','וזכות','בזכות','דין'):return 'kdimˈa'
    if w=='קדימה' and x=='kadimˈa':return 'kadˈima'
    if w=='עצור' and (i==0 or prev in('תמרור','התמרור','בתמרור','לתמרור')):return 'ʔatsˈoʁ'
    if w=='פרטי' and prev in('נוסעים','רכב','ברכב','לרכב','אוטובוס','שירות'):return 'pʁatˈi'
    if w=='מעבר' and False:return x
    if re.fullmatch(r'[הבלושכמ]{0,3}בלם',w) and not(prev and re.fullmatch('ה?נהג|לא|הוא',prev)):return re.sub(r'([bv])(a?)lˈam$',r'\1ˈelem',x)
    if re.fullmatch(r'[א-ת]{0,3}מרבי(ת|ים|יות)?',w):return x.replace('meʁav','meʁab')
    if w.endswith('מצמד'):return re.sub(r'm[aie]tsm(ˈ?)[aeo]d$','matsmˈed',x)
    if 'מחוו' in w:return re.sub(r'm[ei]χav?v','maχv',re.sub(r'm[eia]χava','maχva',x))
    if 'קילוואט' in w:return x.replace('kilv','kilov').replace('kˈilv','kˈilov')
    return x
