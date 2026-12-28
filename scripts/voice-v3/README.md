# הקלטת קול BlueTTS v3

הסקריפטים שיצרו את voice/v5/yaelnew. הנתיבים בקוד מצביעים על סביבת העבודה המקורית (/home/claude/v3) ויש להתאים אותם.

- lex.py: טקסט לפונמות (מספרים לפי מין, שמות אותיות, מילון). corr.py: תיקוני מילים שנמצאו בסריקת עקביות.
- rec3.py: הקלטה מלאה שניתן להמשיך אחרי הפסקה. redo.py: הקלטה מחדש של מה שתוקן. assemble.py: העתקה לאפליקציה ובניית index.json.
- recorded.json: לכל קטע [טקסט, IPA, מהירות, ניסיון]. ה-seed הוא crc32("<he>" + IPA + "</he>") + ניסיון * 7919.
- scan.py, judge.py: תמלול כל הקטעים וסינון הבדלי כתיב. merge.py: קול אחד, קטע שאינו ב-voice/v5/yaelnew/index.json מושמע מ-voice/v4/yael (הרשימה והסיבה ב-picked-2.5.json).
- fixmahvan.py: תיקון ההגייה של מחוון, מטפה ומברז.
- orpause.py, oorun.py: עצירה נשמעת לפני ואחרי המילה "או".
- הסברים: collect.py (אוסף מהאפליקציה כל משפט שמוקרא אחרי תשובה) → hash4.mjs → ipa4.py → fix4.py (תיקוני הגייה) → rec4.py → apply4.py → merge.py. asrdir.py: בדיקה בזיהוי דיבור.
