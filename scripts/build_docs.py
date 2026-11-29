from pathlib import Path
import html,re,zipfile
root=Path(__file__).resolve().parents[1]
def inline(s):
 s=html.escape(s)
 s=re.sub(r'\[([^\]]+)\]\((https?://[^\s)]+)\)',r'<a href="\2" target="_blank" rel="noopener">\1</a>',s)
 s=re.sub(r'\*\*([^*]+)\*\*',r'<strong>\1</strong>',s)
 return re.sub(r'`([^`]+)`',r'<code>\1</code>',s)
def md(s):
 out=[];table=False;code=False
 for l in s.splitlines():
  if l.startswith('```'):
   if code:out.append('</code></pre>')
   else:out.append('<pre dir="ltr"><code>')
   code=not code;continue
  if code:out.append(html.escape(l)+'\n');continue
  if l.startswith('|'):
   if re.match(r'^\|[\s:|\-]+$',l):continue
   if not table:out.append('<div class="table"><table>');table=True
   out.append('<tr>'+''.join('<td>'+inline(c.strip())+'</td>' for c in l.strip('|').split('|'))+'</tr>');continue
  if table:out.append('</table></div>');table=False
  if not l.strip():continue
  if l.startswith('#'):
   n=min(len(l)-len(l.lstrip('#')),4);out.append(f'<h{n}>'+inline(l.lstrip('# '))+f'</h{n}>')
  elif l.startswith('- '):out.append('<p class="bullet">• '+inline(l[2:])+'</p>')
  else:out.append('<p>'+inline(l)+'</p>')
 if table:out.append('</table></div>')
 return ''.join(out)
files=[root/'docs/MILESTONE_REPORT.md',root/'README.md']+sorted(p for p in (root/'docs').glob('*.md') if p.name!='MILESTONE_REPORT.md')
page='''<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>כאן ועכשיו · מרכז הפרויקט</title><style>*{box-sizing:border-box}body{margin:0;background:#f7f7f0;color:#294d3c;font:16px/1.8 Arial,sans-serif}header,main{max-width:1100px;margin:auto;padding:30px 22px}header{border-bottom:1px solid #dce1d5}h1{line-height:1.3}header h1{font-size:42px}a{color:#294d3c;text-underline-offset:4px}.links{display:flex;gap:20px;flex-wrap:wrap}details{border-bottom:1px solid #ccd6c6;padding:18px 0}summary{cursor:pointer;font-weight:bold;font-size:18px}article{padding:20px;background:#fffef9;margin-top:15px;border-radius:16px;overflow-wrap:anywhere}.table{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}td{border:1px solid #dce1d5;padding:10px;min-width:100px;vertical-align:top}tr:first-child{background:#e8eddf;font-weight:bold}pre{background:#e8eddf;padding:20px;overflow:auto;white-space:pre-wrap;font-size:13px}code{direction:ltr}article h1{font-size:28px}article h2{font-size:23px}.bullet{margin:5px 0}small{color:#647268}button:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid purple} @media(max-width:600px){header h1{font-size:32px}article{padding:15px}summary{font-size:16px}}</style></head><body><header><small>HERE & NOW / PROJECT WORKSPACE / 28.11.2026</small><h1>מרצון קטן.<br>למוצר שעובד.</h1><p>מחקר, החלטות, תכנון ותוצאות בדיקה. מסמכי תכנון אינם אישור תשתית או הוכחת ביקוש.</p><div class="links"><a href="index.html">פתיחת ORBIT</a><a href="here-now-project.zip" download>הורדת קוד ומסמכים (ZIP)</a></div></header><main>'''
for i,p in enumerate(files):page+=f'<details {"open" if i==0 else ""}><summary>{html.escape(p.stem)}</summary><article>'+md(p.read_text())+'</article></details>'
page+='</main></body></html>'
(root/'dist/project.html').write_text(page)
with zipfile.ZipFile(root/'dist/here-now-project.zip','w',zipfile.ZIP_DEFLATED) as z:
 for p in [root/'README.md',root/'AGENTS.md',root/'.gitignore',*sorted((root/'docs').glob('*.md')),*sorted((root/'docs/design').glob('*.jpg')),*sorted((root/'tests').glob('*')),*sorted((root/'scripts').glob('*.py')),root/'dist/index.html',root/'dist/app.js',root/'dist/demo-model.js',root/'dist/pulse-model.js',root/'dist/pulse-ui.js',root/'dist/style.css',root/'dist/project.html',*sorted((root/'dist/art').glob('*.webp'))]:
  z.write(p,str(p.relative_to(root)))
print(f'Built project.html and ZIP; {len(files)} documents.')
