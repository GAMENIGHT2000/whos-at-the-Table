const themes=new Map([
  ['almost innocent','mystery'],
  ['azul','kingdom'],
  ['century','ancient'],
  ['container','harbor'],
  ['dune: imperium','space'],
  ['flamecraft','kingdom'],
  ['hive','woodland'],
  ['millennium blade','adventure'],
  ['millennium blades','adventure'],
  ['mysterium park','mystery'],
  ['return to dark tower','tower'],
  ['river valley jewelcraft','woodland'],
  ['3 magi','kingdom'],
  ['three magi','kingdom'],
]);

export function recapTheme(title){
  const name=title?.trim().toLowerCase();
  if(name?.startsWith('hive:'))return 'woodland';
  if(name?.startsWith('century:'))return 'ancient';
  return themes.get(name)||'awards-stage';
}
