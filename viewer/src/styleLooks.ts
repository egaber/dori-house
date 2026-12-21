import { categories,choose,type Category,type Choice,type Styles } from './designLibrary';

export interface Look {
  name:string;
  family:Choice['family'];
  picks:Record<Category,string>;
  upper?:string;
  reel:string;
}
export interface Studio {
  name:string;
  hebrew:string;
  account:string;
  project:string;
  looks:Look[];
}

// Original combinations for this floor plan, not product specifications from the studios.
export const studios:Studio[]=[
  {name:'RUST Architects',hebrew:'ראסט אדריכלים',account:'rust_arch',project:'https://www.archdaily.com/946255/family-house-extension-in-tel-aviv-rust-architects',looks:[
    {name:'Concrete & cognac',family:'loft',upper:'milk',reel:'DbxDI1_sa7O',picks:{
      exterior:'shutter',wall:'putty',floor:'concrete',window:'belgian',glazing:'slim',entry:'carbon',
      doors:'oak',kitchen:'latte',counter:'snow',stairs:'black',seating:'camel'}},
    {name:'Blush & dark timber',family:'warm',reel:'DZuWlxeAOWQ',picks:{
      exterior:'oyster',wall:'rose',floor:'oak',window:'pair',glazing:'tall',entry:'nut',
      doors:'rib',kitchen:'peach',counter:'storm',stairs:'nut',seating:'russet'}},
  ]},
  {name:'Samet Architects',hebrew:'סמט אדריכלים',account:'samet_architects',project:'https://www.ynetnews.com/real-estate/article/rksmw00qhfx',looks:[
    {name:'Brick veil',family:'warm',upper:'lattice',reel:'DUqUmF0jHqm',picks:{
      exterior:'fair',wall:'chalk',floor:'farm',window:'tall',glazing:'slim',entry:'oak',
      doors:'ash',kitchen:'ivory',counter:'ivory',stairs:'honey',seating:'linen'}},
    {name:'Black studio',family:'loft',upper:'shutter',reel:'DTIqOx5jImm',picks:{
      exterior:'shou',wall:'concrete',floor:'grey',window:'top',glazing:'slim',entry:'carbon',
      doors:'ink',kitchen:'graphite',counter:'grey',stairs:'mono',seating:'camel'}},
    {name:'Botanical study',family:'classic',upper:'lattice',reel:'Dcvr9wJtB_8',picks:{
      exterior:'oyster',wall:'grove',floor:'chestnut',window:'paris',glazing:'pair',entry:'petrol',
      doors:'sage',kitchen:'ivory',counter:'calacatta',stairs:'honey',seating:'moss'}},
  ]},
  {name:'Oberson Architects',hebrew:'דנה אוברזון אדריכלים',account:'oberson_architects',project:'https://oberson-arch.com/he/a-new-serenity/',looks:[
    {name:'Stone & basalt',family:'natural',upper:'shell',reel:'DacnaHgtom0',picks:{
      exterior:'tubza',wall:'split',floor:'basalt',window:'pair',glazing:'slim',entry:'carbon',
      doors:'rib',kitchen:'graphite',counter:'storm',stairs:'black',seating:'chalk'}},
    {name:'Sculpted mineral',family:'minimal',upper:'porcelain',reel:'DZ7RZpBtcE5',picks:{
      exterior:'travertine',wall:'vein',floor:'pearl',window:'bronze',glazing:'bronze',entry:'glass',
      doors:'sand',kitchen:'sand',counter:'arabescato',stairs:'stone',seating:'linen'}},
  ]},
  {name:'Riki Cory Yam',hebrew:'ריקי קורי ים',account:'rikicory18_interior_design',project:'https://inandout.co.il/projects/riki-kori/',looks:[
    {name:'Antique blue',family:'bold',upper:'oyster',reel:'C7LcJrrI4g4',picks:{
      exterior:'chalkstone',wall:'blue',floor:'indigo',window:'paris',glazing:'belgian',entry:'sage',
      doors:'walnut',kitchen:'blue',counter:'snow',stairs:'nut',seating:'sea'}},
    {name:'Checkerboard hall',family:'country',reel:'CvRoHRuo6Tb',picks:{
      exterior:'buff',wall:'dado',floor:'check',window:'olive',glazing:'paris',entry:'glass',
      doors:'sage',kitchen:'ivory',counter:'calacatta',stairs:'paris',seating:'sage'}},
    {name:'Ink borders & ivory',family:'classic',reel:'DUc_CK8CAHe',picks:{
      exterior:'whitebrick',wall:'paris',floor:'inlay',window:'belgian',glazing:'belgian',entry:'black',
      doors:'ink',kitchen:'display',counter:'arabescato',stairs:'blue',seating:'navy'}},
  ]},
  {name:'Keren Niv Toledano',hebrew:'קרן ניב טולדנו',account:'kerennivtoledano',project:'https://archello.com/project/urban-chic-2',looks:[
    {name:'Paris in chalk',family:'classic',reel:'DB-01g4I5X1',picks:{
      exterior:'meleke',wall:'paris',floor:'chevron',window:'paris',glazing:'paris',entry:'nut',
      doors:'paris',kitchen:'white',counter:'calacatta',stairs:'blue',seating:'chalk'}},
    {name:'Ink & brass',family:'bold',upper:'milk',reel:'DC049NxoMV-',picks:{
      exterior:'belgian',wall:'ink',floor:'parquet',window:'belgian',glazing:'prairie',entry:'ox',
      doors:'blue',kitchen:'ink',counter:'arabescato',stairs:'paris',seating:'camel'}},
    {name:'Cane library',family:'warm',reel:'Cxn0n5nI9Jj',picks:{
      exterior:'shell',wall:'walnut',floor:'versailles',window:'fine',glazing:'tall',entry:'nut',
      doors:'walnut',kitchen:'wicker',counter:'nero',stairs:'glass',seating:'wine'}},
  ]},
  {name:'Ben David – Goldberg',hebrew:'בן דוד גולדברג אדריכלים',account:'ben_david_goldberg_architects',project:'https://ibd-arc.co.il/projects/house-around-a-hammock',looks:[
    {name:'Timber courtyard',family:'warm',upper:'milk',reel:'DgptWEVqWTT',picks:{
      exterior:'cedar',wall:'chalk',floor:'oat',window:'white',glazing:'slim',entry:'oak',
      doors:'milk',kitchen:'nordic',counter:'snow',stairs:'mesh',seating:'linen'}},
    {name:'Mountain stone',family:'med',upper:'oak',reel:'DO6ClzJjMj0',picks:{
      exterior:'galil',wall:'stone',floor:'blond',window:'top',glazing:'tall',entry:'carbon',
      doors:'oak',kitchen:'mocha',counter:'ivory',stairs:'stringer',seating:'chalk'}},
    {name:'Ivory & honey vein',family:'warm',upper:'oyster',reel:'DH8VIoIoz65',picks:{
      exterior:'travertine',wall:'honeyvein',floor:'cream',window:'bronze',glazing:'bronze',entry:'oak',
      doors:'paris',kitchen:'sand',counter:'calacatta',stairs:'travertine',seating:'modular'}},
  ]},
  {name:'Nirit Frenkel',hebrew:'נירית פרנקל',account:'frenkel.nirit',project:'https://archello.com/project/straight-out-of-a-magazine',looks:[
    {name:'Limestone cottage',family:'country',upper:'oyster',reel:'Dee8gjIix6b',picks:{
      exterior:'rubble',wall:'ash',floor:'farm',window:'belgian',glazing:'top',entry:'barn',
      doors:'sage',kitchen:'farm',counter:'ivory',stairs:'honey',seating:'linen'}},
    {name:'Garden brasserie',family:'classic',upper:'milk',reel:'DZX46Guiakp',picks:{
      exterior:'buff',wall:'milkbrick',floor:'cream',window:'fine',glazing:'belgian',entry:'black',
      doors:'ink',kitchen:'ink',counter:'calacatta',stairs:'nut',seating:'camel'}},
    {name:'Oak roundels & cane',family:'country',upper:'barn',reel:'DUCw3eCgp_e',picks:{
      exterior:'chalkstone',wall:'dado',floor:'oak',window:'cross',glazing:'roundels',entry:'barn',
      doors:'walnut',kitchen:'reed',counter:'snow',stairs:'honey',seating:'linen'}},
    {name:'Iron medallion',family:'classic',upper:'milk',reel:'DWk6JbhAlTT',picks:{
      exterior:'meleke',wall:'paris',floor:'sand',window:'medallion',glazing:'medallion',entry:'glass',
      doors:'walnut',kitchen:'display',counter:'arabescato',stairs:'nut',seating:'bench'}},
  ]},
  {name:'Adi Shani',hebrew:'עדי שני',account:'adimshani',project:'https://www.adishani.com/',looks:[
    {name:'Light oak & mesh',family:'minimal',reel:'DDT8LP3odT7',picks:{
      exterior:'milk',wall:'chalk',floor:'pearl',window:'pair',glazing:'slim',entry:'oak',
      doors:'milk',kitchen:'nordic',counter:'snow',stairs:'mesh',seating:'chalk'}},
    {name:'Black outline',family:'warm',upper:'milk',reel:'DSWte6sDX_D',picks:{
      exterior:'poured',wall:'micro',floor:'oat',window:'top',glazing:'belgian',entry:'black',
      doors:'ash',kitchen:'graphite',counter:'snow',stairs:'stringer',seating:'ink'}},
  ]},
  {name:'Halel Architecture',hebrew:'הלל אדריכלות',account:'halel.architecture',project:'https://halel.co.il/en/',looks:[
    {name:'Sage & brick',family:'country',upper:'oyster',reel:'DaiBYsVMQ12',picks:{
      exterior:'pine',wall:'brick',floor:'oak',window:'belgian',glazing:'tall',entry:'sage',
      doors:'paris',kitchen:'farm',counter:'snow',stairs:'stringer',seating:'chalk'}},
    {name:'Urban timber',family:'natural',upper:'teak',reel:'Dg97wENoPMl',picks:{
      exterior:'fog',wall:'putty',floor:'farm',window:'ladder',glazing:'top',entry:'petrol',
      doors:'oak',kitchen:'flute',counter:'ivory',stairs:'glass',seating:'linen'}},
    {name:'Lagoon & oak',family:'bold',reel:'Dc-hlBkAIvq',picks:{
      exterior:'milk',wall:'milkbrick',floor:'blond',window:'pair',glazing:'top',entry:'white',
      doors:'milk',kitchen:'lagoon',counter:'oak',stairs:'stringer',seating:'chalk'}},
  ]},
];

export function applyLook(look:Look){
  let book:Styles={};
  for(const key of categories)book=choose(book,key,'all',look.picks[key]);
  if(look.upper)for(const level of ['F','A'] as const)book=choose(book,'exterior',level,look.upper);
  return book;
}
