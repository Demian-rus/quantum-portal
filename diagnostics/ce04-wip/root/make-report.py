from pathlib import Path
import json,sys
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
root=Path(__file__).parent;p=Path(sys.argv[1]) if len(sys.argv)>1 else root/'report-data.json';d=json.loads(p.read_text(encoding='utf-8'));w=Workbook();w.remove(w.active)
sheets=[('Итоги','summary'),('Принятые слова','words'),('Сложность по режимам','difficulty'),('Слепые проверки','blind'),('Спорные совпадения','duplicates'),('Отклонения','rejected'),('38 подборок','themes'),('Хиты 1995–2015','songs'),('Доступность','access'),('Проверки','tests')]
for title,key in sheets:
 rows=d.get(key);assert isinstance(rows,list) and rows and isinstance(rows[0],list),key;n=len(rows[0]);assert all(len(r)==n for r in rows),key
 ws=w.create_sheet(title);ws.sheet_view.showGridLines=False;ws.freeze_panes='B2' if key in ['words','difficulty','songs','access'] else 'A2';ws.sheet_properties.pageSetUpPr.fitToPage=True
 for i,r in enumerate(rows,1):
  for j,value in enumerate(r,1):
   c=ws.cell(i,j,value)
   if i==1:c.fill=PatternFill('solid',fgColor='18243A');c.font=Font(name='Calibri',size=11,color='B9F7EE',bold=True);c.alignment=Alignment(wrap_text=True,vertical='center')
   else:
    c.font=Font(name='Calibri',size=10,color='18243A');c.alignment=Alignment(vertical='top',wrap_text=True)
    if isinstance(value,str) and value.startswith(('https://','http://')) and ' ' not in value:c.hyperlink=value;c.font=Font(name='Calibri',size=10,color='146C94',underline='single')
    if i%2==0:c.fill=PatternFill('solid',fgColor='F1F6FA')
 ws.row_dimensions[1].height=30;ws.auto_filter.ref=ws.dimensions
 for j in range(1,n+1):
  sample=[str(r[j-1] or '') for r in rows[:min(len(rows),200)]];width=min(64,max(13,len(sample[0])+4,sorted(map(len,sample))[int(0.9*(len(sample)-1))]+2));ws.column_dimensions[get_column_letter(j)].width=42 if any(s.startswith('https://') for s in sample) else width
 for i,r in enumerate(rows[1:],2):
  lines=max(1,max((int(len(str(v or ''))//max(12,ws.column_dimensions[get_column_letter(j)].width-2))+1 for j,v in enumerate(r,1)),default=1));ws.row_dimensions[i].height=min(84,15*lines+3)
 ws.sheet_properties.tabColor={'summary':'12A6A1','words':'7663CE','difficulty':'7663CE','blind':'D39C3D','duplicates':'D39C3D','rejected':'D39C3D','themes':'12A6A1','songs':'7663CE','access':'12A6A1','tests':'12A6A1'}[key]
out=Path(sys.argv[2]) if len(sys.argv)>2 else root/'QUIP-CE04-30000.xlsx';w.save(out);v=load_workbook(out,read_only=True);assert v.sheetnames==[x[0] for x in sheets]
for name,key in sheets:assert v[name].max_row==len(d[key]),(name,v[name].max_row,len(d[key]))
print(out,out.stat().st_size,{name:v[name].max_row-1 for name,key in sheets})
