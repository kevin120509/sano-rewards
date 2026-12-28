// One-time source migration: literal user-facing text becomes explicit translation calls, no DOM rewriting.
const ts=require('typescript'),fs=require('fs'),path=require('path');
const catalog=new Set(['src/lib/en-client.tsv','src/lib/en-admin.tsv'].flatMap(p=>fs.readFileSync(p,'utf8').split(/\r?\n/).filter(s=>s.includes('|')).map(s=>s.slice(0,s.indexOf('|')))));
function walk(dir){const result=[];for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())result.push(...walk(p));else if(e.name.endsWith('.tsx'))result.push(p)}return result}
let count=0;
for(const p of [...walk('src/components'),...walk('src/screens'),'src/App.tsx']){
 if(p.endsWith('LanguageSwitch.tsx'))continue;
 const source=fs.readFileSync(p,'utf8');if(source.includes('useLocale, tr')||source.includes('tr, useLocale'))continue;
 const sf=ts.createSourceFile(p,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const edits=[],owners=new Set;
 function component(n){for(let q=n;q;q=q.parent){if(ts.isFunctionDeclaration(q)&&q.name&&/^[A-Z]/.test(q.name.text)&&q.body&&n.pos>=q.body.pos)return q}return null}
 function add(n,owner,text,start=n.getStart(sf)){edits.push({start,end:n.end,text});owners.add(owner);count++}
 function validLiteral(n){const p=n.parent;if(ts.isJsxAttribute(p))return ['label','title','alt','placeholder','aria-label'].includes(p.name.getText(sf));if(ts.isLiteralTypeNode(p)||ts.isImportDeclaration(p)||ts.isExportDeclaration(p)||ts.isCaseClause(p)||ts.isPropertyAssignment(p)&&p.name===n||ts.isElementAccessExpression(p)||ts.isBinaryExpression(p)&&[ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken,ts.SyntaxKind.EqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsToken].includes(p.operatorToken.kind))return false;return true}
 function visit(n){
  const owner=component(n);
  if(owner&&ts.isJsxText(n)){
    const raw=n.getFullText(sf);const key=raw.replace(/\s+/g,' ').trim();
    if(catalog.has(key)){const lead=/^ +/.test(raw)?' ':'';const tail=/ +$/.test(raw)?' ':'';add(n,owner,'{'+(lead?JSON.stringify(lead)+'+':'')+'tr('+JSON.stringify(key)+')'+(tail?'+'+JSON.stringify(tail):'')+'}',n.getFullStart());return}
  }
  if(owner&&(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))&&catalog.has(n.text)&&validLiteral(n)){
    const call='tr('+JSON.stringify(n.text)+')';add(n,owner,ts.isJsxAttribute(n.parent)?'{'+call+'}':call);return;
  }
  if(owner&&ts.isTemplateExpression(n)){
    let key=n.head.text;const args=[];n.templateSpans.forEach((span,i)=>{key+='{'+i+'}'+span.literal.text;args.push(span.expression.getText(sf))});
    if(catalog.has(key)){add(n,owner,'tr('+JSON.stringify(key)+','+args.join(',')+')');return}
  }
  ts.forEachChild(n,visit);
 }
 visit(sf);if(!edits.length)continue;
 for(const owner of owners)edits.push({start:owner.body.getStart(sf)+1,end:owner.body.getStart(sf)+1,text:'\n  useLocale();'});
 const imp=path.relative(path.dirname(p),'src/lib/i18n').replace(/\\/g,'/');edits.push({start:0,end:0,text:"import { useLocale, tr } from '"+(imp.startsWith('.')?imp:'./'+imp)+"';\n"});
 let result=source;for(const e of edits.sort((a,b)=>b.start-a.start||b.end-a.end))result=result.slice(0,e.start)+e.text+result.slice(e.end);
 fs.writeFileSync(p,result);console.log(p,edits.length-owners.size-1);
}
console.log('Translated literal occurrences:',count);