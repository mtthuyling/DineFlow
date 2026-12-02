"""Preserve the original embedded workbook when the importer omits its relationship."""
import sys,zipfile,posixpath,hashlib
from pathlib import Path
from xml.etree import ElementTree as E
source,target=map(Path,sys.argv[1:3]);c='http://schemas.openxmlformats.org/drawingml/2006/chart';r='http://schemas.openxmlformats.org/officeDocument/2006/relationships';pr='http://schemas.openxmlformats.org/package/2006/relationships'
with zipfile.ZipFile(source) as z:
 chart=next(n for n in z.namelist() if n.endswith('/chart1.xml'))
 relfile=posixpath.join(posixpath.dirname(chart),'_rels',posixpath.basename(chart)+'.rels')
 rel=next(x for x in E.fromstring(z.read(relfile)) if x.get('Type','').endswith('/package'))
 workbook=posixpath.normpath(posixpath.join(posixpath.dirname(chart),rel.get('Target')))
 data=z.read(workbook)
with zipfile.ZipFile(target) as z:parts={n:z.read(n) for n in z.namelist()}
chart=next(n for n in parts if n.endswith('/chart1.xml'));relfile=posixpath.join(posixpath.dirname(chart),'_rels',posixpath.basename(chart)+'.rels')
rels=E.fromstring(parts[relfile]) if relfile in parts else E.Element('{'+pr+'}Relationships')
rid='rIdPreservedWorkbook';dest='ppt/embeddings/preserved-source-workbook.xlsx'
E.SubElement(rels,'{'+pr+'}Relationship',Id=rid,Type=r+'/package',Target=posixpath.relpath(dest,posixpath.dirname(chart)))
xml=E.fromstring(parts[chart])
for item in list(xml):
 if item.tag=='{'+c+'}externalData':xml.remove(item)
E.SubElement(xml,'{'+c+'}externalData',{'{'+r+'}id':rid})
parts[chart]=E.tostring(xml,encoding='utf-8',xml_declaration=True);parts[relfile]=E.tostring(rels,encoding='utf-8',xml_declaration=True);parts[dest]=data
ct='http://schemas.openxmlformats.org/package/2006/content-types';types=E.fromstring(parts['[Content_Types].xml'])
if not any(x.get('Extension')=='xlsx' for x in types):E.SubElement(types,'{'+ct+'}Default',Extension='xlsx',ContentType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
E.register_namespace('',ct)
parts['[Content_Types].xml']=E.tostring(types,encoding='utf-8',xml_declaration=True)
with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
 for name,value in parts.items():z.writestr(name,value)
print('Preserved source workbook SHA256:',hashlib.sha256(data).hexdigest())
