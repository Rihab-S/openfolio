export const THEMES = [
 {id:'atelier',name:'Atelier',desc:'Éditorial et chaleureux',bg:'#f8f6f0',ink:'#242623',accent:'#44725d',surface:'#e9e9de',style:'editorial'},
 {id:'studio',name:'Studio',desc:'Minimalisme graphique',bg:'#ffffff',ink:'#171717',accent:'#6455e7',surface:'#f1f0f8',style:'minimal'},
 {id:'terminal',name:'Terminal',desc:'Sombre et technique',bg:'#101820',ink:'#e9f4f0',accent:'#61e6ad',surface:'#1b2b35',style:'tech'},
 {id:'rivage',name:'Rivage',desc:'Clair et serein',bg:'#ecf5f7',ink:'#173746',accent:'#147b95',surface:'#d7e8ee',style:'split'},
 {id:'muse',name:'Muse',desc:'Artistique et expressif',bg:'#ffebe5',ink:'#442328',accent:'#a63248',surface:'#ffd4d0',style:'editorial'},
 {id:'ambition',name:'Ambition',desc:'Professionnel et précis',bg:'#f5f7fa',ink:'#132b46',accent:'#285bb0',surface:'#e3ebf5',style:'sidebar'},
 {id:'noir',name:'Noir',desc:'Contraste et élégance',bg:'#181818',ink:'#faf5e8',accent:'#e1bc78',surface:'#303030',style:'minimal'},
 {id:'sauge',name:'Sauge',desc:'Naturel et doux',bg:'#edf0e7',ink:'#273d2c',accent:'#46683d',surface:'#d5decc',style:'split'},
 {id:'pixel',name:'Pixel',desc:'Cartes et couleurs',bg:'#f3edff',ink:'#251b46',accent:'#6334cc',surface:'#e5d9fa',style:'bento'},
 {id:'papier',name:'Papier',desc:'CV classique et typographique',bg:'#fffdf8',ink:'#28251f',accent:'#934e2d',surface:'#eee8dc',style:'sidebar'}
] as const;
export type ThemeId = typeof THEMES[number]['id'];
export type Entry = {title:string,subtitle:string,date:string,description:string,url:string};
export type Portfolio = {name:string,role:string,location:string,bio:string,email:string,website:string,linkedin:string,github:string,photo:string,cv:string,theme:ThemeId,accent:string,skills:string[],projects:Entry[],experience:Entry[],education:Entry[],certifications:Entry[]};
export type Saved = {slug:string,draft:Portfolio,published:boolean,updatedAt:number};
export const emptyEntry=():Entry=>({title:'',subtitle:'',date:'',description:'',url:''});
export const blank=():Portfolio=>({name:'',role:'',location:'',bio:'',email:'',website:'',linkedin:'',github:'',photo:'',cv:'',theme:'atelier',accent:'',skills:[],projects:[],experience:[],education:[],certifications:[]});
export const sample:Portfolio={...blank(),name:'Camille Laurent',role:'Designer produit & exploratrice digitale',location:'Lille, France',bio:'Je conçois des expériences numériques utiles, sensibles et intuitives. J’aime transformer des idées complexes en solutions simples, qui font vraiment la différence.',skills:['Figma','UX Research','Design system','Prototypage','UI Design'],projects:[{...emptyEntry(),title:'Maison Sauvage',subtitle:'Identité & design web',description:'Une expérience e-commerce qui reconnecte à l’essentiel.'},{...emptyEntry(),title:'Bloom',subtitle:'Application mobile',description:'Un compagnon pour construire de meilleures habitudes.'}],experience:[{...emptyEntry(),title:'Product Designer',subtitle:'Studio Latitude',date:'2023 – Aujourd’hui',description:'Conception et amélioration d’expériences digitales.'}],education:[{...emptyEntry(),title:'Master Design numérique',subtitle:'École de design',date:'2021 – 2023'}]};
export function validSlug(s:unknown):s is string{return typeof s==='string'&&/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(s);}
export function slugify(s:string){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40).replace(/-+$/,'');}
export function safeUrl(s:unknown):string {if(typeof s!=='string'||!s)return '';try{const u=new URL(s);return (u.protocol==='https:'&&!u.username&&!u.password)?u.href:'';}catch{return '';}}
export function validatePortfolio(value:unknown):Portfolio {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Portfolio invalide.');
 const obj=value as Record<string,unknown>, out=blank();
 const string=(v:unknown,max:number)=>{if(typeof v!=='string'||v.length>max)throw new Error('Champ invalide ou trop long.');return v.trim();};
 for(const k of ['name','role','location','bio','email','website','linkedin','github','photo','cv'] as const)out[k]=string(obj[k],k==='bio'?3000: k==='name'||k==='role'||k==='location'?150:500);
 for(const k of ['website','linkedin','github','photo','cv'] as const)if(out[k]&&!safeUrl(out[k]))throw new Error('Utilisez des liens HTTPS valides.');
 if(out.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw new Error('Adresse e-mail invalide.');
 const theme=THEMES.find(t=>t.id===obj.theme);if(!theme)throw new Error('Thème inconnu.');out.theme=theme.id;
 out.accent=string(obj.accent,7);if(out.accent&&!/^#[\da-fA-F]{6}$/.test(out.accent))throw new Error('Couleur invalide.');
 if(!Array.isArray(obj.skills)||obj.skills.length>30)throw new Error('Maximum 30 compétences.');
 out.skills=obj.skills.map(x=>string(x,80)).filter(Boolean);
 for(const k of ['projects','experience','education','certifications'] as const){const arr=obj[k];if(!Array.isArray(arr)||arr.length>20)throw new Error('Maximum 20 éléments par rubrique.');out[k]=arr.map(x=>{if(!x||typeof x!=='object'||Array.isArray(x))throw new Error('Élément invalide.');const e=x as Record<string,unknown>;const result={title:string(e.title,150),subtitle:string(e.subtitle,150),date:string(e.date,100),description:string(e.description,1500),url:string(e.url,500)};if(result.url&&!safeUrl(result.url))throw new Error('Lien HTTPS invalide.');return result;}).filter(e=>e.title||e.subtitle||e.description||e.date||e.url);}
 return out;
}
