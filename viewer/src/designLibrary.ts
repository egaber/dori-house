import type { DoorFinish,DoorStyle } from './frontDoor';
import type { Railing,StairStyle } from './options';
import type { Id } from './plan';
import type { ArmchairStyle } from './seating';

export const references={
  stone:['Grebelsky · Jerusalem stone','https://grebelsky.com/'],
  stonework:['Limestone finishes','https://lincostone.com/'],
  timber:['Thermory · timber façades','https://thermory.com/blog-and-news/beautiful-facades-with-vertical-timber-cladding/'],
  mineral:['Terraco · render collections','https://www.terraco.com/harmonious-inspiration/'],
  cement:['EQUITONE · fibre cement','https://www.equitone.com/en-us/projects-en-us/'],
  ceramic:['MOEDING · ceramic façades','https://www.moeding.de/our-product-solutions/?lang=en'],
  metal:['RHEINZINK · metal systems','https://www.rheinzink.com/products/facade-systems/'],
  facade:['All In Facade · material index','https://gallery.allinfacade.com/'],
  louvres:['Southern Shutter · louvres','https://www.southernshutter.com/gallery/exterior'],
  gabion:['Enviromesh · gabion cladding','https://enviro-mesh.com/category/architectural-cladding/'],
  shakes:['Alside · shakes & scallops','https://www.alside.com/product-catalog/siding/architectural-classics-shakes-and-scallops/'],
  expanded:['ArchitEx · expanded mesh','https://architexmesh.com/aachen/'],
  corkboard:['Amorim · Casa da Levada','https://amorimcorksolutions.com/en-us/knowledge-center/case-studies/casa-da-levada-portugal/'],
  green:['Sempergreen · planted façades','https://www.sempergreen.com/project/surrounded-by-greenery-on-all-sides-nature-integrated-living-at-cartesius-in-utrecht/'],
  glass:['Alum Eshet · glass & panel façades','https://www.alumeshet.co.il/en/cladding/'],
  brick:['Samet · brick screen','https://www.ynetnews.com/real-estate/article/rksmw00qhfx'],
  wall:['Wall Haus · panelling','https://wall-haus.com/design-library'],
  leather:['First Class MasterCraft · leather panels','https://firstclassmastercraft.com/leather-wall-panels/'],
  cork:['Granorte · cork walls & floors','https://www.granorte.pt/en/support/image-gallery'],
  foliage:['LUXE · botanical wallpapers','https://luxesource.com/architecture-design/botanical-wallpapers-and-wallcoverings/'],
  floor:['Karndean · laying patterns','https://www.karndean.com/en-us/floors/inspiration/discover/laying-patterns/'],
  versailles:['Schotten & Hansen · Versailles panels','https://www.schotten-hansen.com/en/floor/parquet-versailles/'],
  inlay:['Riki Cory · patterned tile','https://www.instagram.com/rikicory18_interior_design/reel/DUc_CK8CAHe/'],
  ivory:['Ben David – Goldberg · pale marble','https://www.instagram.com/ben_david_goldberg_architects/reel/DH8VIoIoz65/'],
  window:['Andersen · grille patterns','https://www.andersenwindows.com/windows-and-doors/options-and-accessories/grilles'],
  casement:['Sun Windows · divided lights','https://sunwindows.com/grille-patterns.html'],
  fanlight:['Chablais · arches & fanlights','https://chablais-european-windows.com/special-shape-wood-windows/'],
  roundels:['Nirit Frenkel · roundel transom','https://www.instagram.com/frenkel.nirit/reel/DUCw3eCgp_e/'],
  medallion:['Nirit Frenkel · iron medallion','https://www.instagram.com/frenkel.nirit/reel/DWk6JbhAlTT/'],
  glazing:['Tuval · steel profiles','https://tuvalminimal.com/en/'],
  door:['Simpson · door gallery','https://www.simpsondoor.com/find-a-door/Gallery/?doorTypeID=all-door-designs'],
  glassdoor:['ITALdoors · glazed swing door','https://italdoors.com/product/glass-quadro-line/'],
  kitchen:['deVOL · Shaker kitchens','https://www.devolkitchens.com/pages/real-shaker-kitchen'],
  display:['deVOL · glazed wall cabinets','https://www.devolkitchens.com/pages/barleycroft-kitchen'],
  steel:['Elle Decoration · stainless kitchens','https://www.elledecoration.co.uk/inspiration/kitchens/a63633497/stainless-steel-kitchens/'],
  cane:['Foxstow · cane inserts','https://www.foxstowkitchens.co.uk/blog/rattan-shaker-doors-bring-warmth-and-texture-to-your-kitchen'],
  joinery:['Halel · kitchen palettes','https://www.instagram.com/halel.architecture/reel/DcJSkdgsuBi/'],
  worktop:['Mantra · kitchen combinations','https://www.mantracabinets.com/inspiration-gallery/'],
  modern:['Adi Shani · interiors','https://www.adishani.com/'],
  slab:['Oberson · stone interiors','https://oberson-arch.com/he/a-new-serenity/'],
  stairs:['Keuka · stairs and rails','https://www.keuka-studios.com/gallery/'],
  slats:['Reeve · slatted oak stairs','https://www.reeveandco.com/bespoke-staircase-manufacturer/'],
  seats:['In & Out · furniture','https://inandout.co.il/projects/riki-kori/'],
  sofas:['Vanguard · sofa configurations','https://www.vanguardfurniture.com/roomscenes/All/Envision'],
} as const;
type Source=keyof typeof references;
export const families={
  minimal:'Minimal',warm:'Warm modern',med:'Mediterranean',loft:'Industrial',
  country:'Country',classic:'Classic',bold:'Eclectic',natural:'Natural',
};
type Family=keyof typeof families;
export const patterns={
  lime:'Limewash',stucco:'Mineral render',cast:'Cast concrete',form:'Board formed',sand:'Honed stone',
  blocks:'Ashlar',tooled:'Chiselled',split:'Split face',rubble:'Fieldstone',ledge:'Dry stack',vein:'Vein cut',marble:'Marble',
  strata:'Rammed earth',brick:'Running bond',flemish:'Flemish bond',stack:'Stack bond',screen:'Screen relief',baguette:'Ribbed units',
  boards:'Vertical boards',battens:'Slats',mixed:'Mixed battens',lap:'Shiplap',rib:'Reeded',
  batten:'Board & batten',louvre:'Louvres',wave:'Corrugated',spandrel:'Back-painted glass',glassblock:'Glass block relief',
  shakes:'Staggered shakes',scallops:'Scalloped shingles',gabion:'Gabion mesh',
  expanded:'Expanded metal',green:'Living wall relief',cork:'Cork',routed:'Routed cork',padded:'Stitched leather',
  seam:'Standing seam',lock:'Flat lock',perforated:'Perforated relief',oxide:'Weathering steel',
  panels:'Panel joints',tiles:'Straight lay',zellige:'Zellige',framed:'Mouldings',dado:'Wainscot',bead:'Beadboard',
  plank:'Planks',diagonal:'Diagonal',basket:'Basket weave',chevron:'Chevron',herring:'Herringbone',
  versailles:'Panel parquet',inlay:'Inlaid borders',
  terrazzo:'Terrazzo',checker:'Check',octagon:'Cabochons',star:'Encaustic',hex:'Hexagon',
  paint:'Satin',veneer:'Wood grain',brushed:'Brushed metal',weave:'Linen',boucle:'Bouclé',hide:'Leather',
  leaves:'Botanical paper',cane:'Woven cane',
};
export type Pattern=keyof typeof patterns;
// u and v are the actual module dimensions in metres, not the size of the texture atlas.
export interface Sample {pattern:Pattern;color:number;u:number;v:number;accent?:number}
export interface Choice {id:string;name:string;family:Family;sample:Sample;source:Source}
const sample=(pattern:Pattern,color:number,u=1,v=u,accent?:number):Sample=>({pattern,color,u,v,accent});
function finish(id:string,name:string,family:Family,source:Source,pattern:Pattern,color:number,u?:number,v?:number,accent?:number):Choice{
  return {id,name,family,source,sample:sample(pattern,color,u,v,accent)};
}

const exterior=[
  finish('milk','Chalk · smooth mineral','minimal','mineral','lime',0xedeae2),
  finish('oyster','Oyster · fine sand','warm','mineral','stucco',0xd5cbb9,.7),
  finish('clay','Burnished earth','med','mineral','lime',0xbd8365),
  finish('ochre','Ochre · coarse render','med','mineral','stucco',0xd0ac79,1.6),
  finish('fog','Grey lime · trowelled','minimal','mineral','lime',0xaca9a0),
  finish('carbon','Anthracite · scraped','loft','mineral','stucco',0x565650,1.4),
  finish('jerusalem','Jerusalem gold · coursed','med','stone','blocks',0xdcc8a2,.66,.31),
  finish('meleke','Meleke · pale honed','classic','stone','sand',0xe6dfcc,.95,.45),
  finish('tubza','Tobzeh · split limestone','med','stone','split',0xcdb795,.53,.26),
  finish('mismis','Mismis · tooled stone','med','stone','tooled',0xe1d6be,.47,.21),
  finish('shell','Shell limestone · long cut','warm','stonework','sand',0xd3caba,1.24,.29),
  finish('rubble','Galilee · fieldstone','country','stonework','rubble',0xbda98b,.46,.31),
  finish('chalkstone','Whitewashed rubble','country','stonework','rubble',0xdfd9c7,.34,.25),
  finish('galil','Pale dry stack','natural','stonework','ledge',0xd4c6a8,.48,.095),
  finish('slate','Slate strips','natural','stonework','ledge',0x625f59,.55,.072),
  finish('basalt','Golan · broken basalt','natural','stonework','split',0x575453,.56,.29),
  finish('gabion','Basalt gabion · steel mesh','loft','gabion','gabion',0x89827a,.15,.10),
  finish('travertine','Ivory travertine','warm','stonework','vein',0xdaceb5,1.2,.6),
  finish('silver','Silver travertine','minimal','stonework','vein',0xb2ada3,1.6,.8),
  finish('sandstone','Desert sandstone','med','stonework','blocks',0xc4976a,.84,.18),
  finish('fair','Fair-face · tie holes','loft','facade','cast',0xb3b2a9,1.22,.61),
  finish('poured','Pale precast panels','minimal','facade','cast',0xd2d0c6,1.5,1.2),
  finish('shutter','Horizontal board cast','loft','facade','form',0xa7a399,2.4,.14),
  finish('rammed','Rammed earth · strata','natural','facade','strata',0xaa7859,2.8,.39),
  finish('cork','Expanded cork panels','natural','corkboard','cork',0x88634a,1,.5),
  finish('green','Planted façade · mixed foliage','natural','green','green',0x253a25,2.4,2.4,0x81984d),
  finish('gfrc','Fluted architectural concrete','minimal','cement','baguette',0xc6c3b8,.075,2.95),
  finish('london','English red brick','classic','brick','brick',0xad5f45,.225,.075,0xd6c3aa),
  finish('belgian','Reclaimed Belgian brick','country','brick','flemish',0xa2735f,.22,.065,0xbeb3a3),
  finish('buff','Buff brick · lime joints','country','brick','brick',0xcebb9e,.23,.072,0xede6d6),
  finish('whitebrick','Painted white brick','country','brick','brick',0xe6e1d5,.23,.074,0xb6b2aa),
  finish('roman','Roman · elongated brick','warm','brick','brick',0x965339,.49,.051,0x6b4437),
  finish('smoked','Smoked clinker','loft','brick','stack',0x584e48,.29,.064,0x2e2827),
  finish('lattice','English brick lattice','bold','brick','screen',0xbc6543,.285,.094,0x42291f),
  finish('breeze','Sand breeze blocks','med','facade','screen',0xd9c6a4,.26,.22,0x73624c),
  finish('ash','Thermo-ash siding','warm','timber','boards',0x926342,.135,2.9),
  finish('pine','Light pine · wide boards','natural','timber','boards',0xc5a176,.19,3.2),
  finish('cedar','Cedar rainscreen','warm','timber','battens',0xab7246,.078,3.2),
  finish('oak','Oak fins · narrow','warm','timber','battens',0xbd9568,.051,3),
  finish('teak','Teak · alternating fins','med','timber','mixed',0x955f35,.095,2.95),
  finish('charred','Charred cedar','loft','timber','boards',0x36302d,.122,2.8),
  finish('silverwood','Weathered ash · silver','natural','timber','lap',0xaaa499,2.4,.16),
  finish('larch','Larch · horizontal lap','country','timber','lap',0xb68656,2.1,.115),
  finish('barn','White board & batten','country','timber','batten',0xe3dfd1,.27,3.1),
  finish('shakes','Cedar tone · stepped shakes','natural','shakes','shakes',0x91614d,.145,.254),
  finish('scallops','Pearl scalloped siding','country','shakes','scallops',0xdeddd6,.16,.18),
  finish('louvre','Teak · horizontal louvres','warm','louvres','louvre',0x99643e,2.4,.084),
  finish('shou','Black timber fins','minimal','timber','mixed',0x343534,.072,3.3),
  finish('cement','Fibre cement · graphite','loft','cement','panels',0x595b59,1.25,2.5),
  finish('linen','Fibre cement · linen','minimal','cement','panels',0xd0cdc6,1.22,.61),
  finish('pin','Perforated cement veil','bold','cement','perforated',0xafada5,.074,.074),
  finish('terracotta','Terracotta rainscreen','med','ceramic','stack',0xbb6748,1.2,.30),
  finish('baguette','Ceramic baguettes','bold','ceramic','baguette',0xb25b3a,.092,1.5),
  finish('flute','Sand ceramic relief','warm','ceramic','baguette',0xe1d0b6,.055,1.2),
  finish('glaze','Bottle green · glazed','bold','ceramic','zellige',0x43665b,.122,.42),
  finish('zinc','Zinc · standing seam','minimal','metal','seam',0x74797a,.43,3.1),
  finish('bronze','Bronze · narrow seams','warm','metal','seam',0x85684e,.265,2.95),
  finish('raven','Black folded aluminium','loft','metal','seam',0x373a3e,.56,3.3),
  finish('wave','Corrugated silver sheet','loft','metal','wave',0xa6a9a9,.08,3.2),
  finish('scale','Zinc diamond shingles','classic','metal','lock',0x85898d,.51,.51),
  finish('verdigris','Patinated copper','bold','metal','lock',0x60887b,.38,.38),
  finish('rust','Weathering steel','loft','facade','oxide',0xa75734,.98,1.94),
  finish('mesh','Bronze perforated sheet','loft','metal','perforated',0x886341,.038,.038),
  finish('expanded','Aluminium · diamond mesh','loft','expanded','expanded',0xaaa9a5,.128,.056,0x262725),
  finish('alu','Aluminium composite','minimal','facade','panels',0xd7d5ce,1.65,.89),
  finish('hpl','HPL · walnut cassette','warm','facade','boards',0x815638,.61,2.44),
  finish('smoke','Smoked glass panels','minimal','glass','spandrel',0x495656,1.45,2.9),
  finish('ice','Frosted glass block relief','bold','glass','glassblock',0xb6cdca,.20),
  finish('porcelain','Porcelain · ivory slabs','minimal','ceramic','tiles',0xe1dbcf,1.2,2.4),
  finish('marble','Porcelain · grey vein','classic','ceramic','marble',0xd6d4ce,1.5,2.9,0x817b72),
];
const wall=[
  finish('chalk','Warm gallery white','minimal','mineral','lime',0xf2efe7),
  finish('putty','Putty · mineral plaster','warm','mineral','stucco',0xdcd1c0,.58),
  finish('rose','Dusty rose · limewash','med','mineral','lime',0xc99f89),
  finish('sage','Olive wash','natural','mineral','lime',0x9da187),
  finish('micro','Smoke microcement','loft','facade','lime',0xa7a59f),
  finish('concrete','Exposed formwork','loft','facade','cast',0xb3afa6,1.2,.6),
  finish('board','Timber imprint','loft','facade','form',0xbdb8aa,2.4,.18),
  finish('split','Split Jerusalem stone','med','stone','split',0xd5c8af,.61,.245),
  finish('stone','Ivory fieldstone','country','stonework','rubble',0xd8ccba,.4,.27),
  finish('vein','Honed travertine','natural','stonework','vein',0xd9c9ad,1.5,.72),
  finish('rosso','Rosso · wine veins','bold','slab','marble',0x804738,1.3,2.65,0xf0d4be),
  finish('statuary','Statuary marble','classic','slab','marble',0xe7e2d9,1.6,2.8,0x817774),
  finish('honeyvein','Ivory marble · honey vein','warm','ivory','marble',0xeee3d5,1.24,2.95,0x987450),
  finish('brick','Reclaimed brick','country','brick','flemish',0xae7355,.23,.07,0xd2c3a9),
  finish('milkbrick','White brick','loft','brick','brick',0xf4f1e7,.21,.075,0xbcbbb4),
  finish('slats','Smoked oak battens','warm','timber','battens',0x8b623e,.048,3),
  finish('oak','Quarter-cut white oak','natural','timber','boards',0xc6a67e,.54,3),
  finish('walnut','Walnut library panels','warm','timber','boards',0x745039,.75,3),
  finish('cork','Carved cork · chevrons','natural','cork','routed',0xb68a61,.48,.48),
  finish('leather','Saddle leather · padded panels','warm','leather','padded',0x885238,.46,.82,0xd0a575),
  finish('flute','Reeded oak','warm','wall','rib',0xb48a5f,.032,3),
  finish('cocoa','Espresso flutes','loft','wall','rib',0x554237,.045,3),
  finish('ash','Pale ash shiplap','country','wall','lap',0xe9e3d6,2.1,.157),
  finish('paris','Ivory boiserie','classic','wall','framed',0xeee5d6,.89,1.4),
  finish('ink','Ink mouldings','classic','wall','framed',0x424648,.8,1.35),
  finish('dado','Sage dado · chalk above','country','wall','dado',0x9a9d8c,.72,1.08,0xece4d6),
  finish('blue','Blue beadboard','country','wall','bead',0x718590,.09,1.28,0xede5d6),
  finish('grove','Olive leaves on linen','natural','foliage','leaves',0xece4d0,.72,.88,0x637259),
  finish('orchard','Orchard · claret & blush','bold','foliage','leaves',0x713c44,.88,1.04,0xe7c2a3),
  finish('glass','Sea glass block relief','loft','glass','glassblock',0xc7d6cd,.19),
  finish('clay','Blush zellige','med','ceramic','zellige',0xc68670,.112,.112),
  finish('jade','Jade kit-kat tile','bold','ceramic','zellige',0x50746b,.047,.21),
  finish('ivory','Ivory kit-kat tile','minimal','ceramic','rib',0xe9e4d7,.038,.24),
  finish('chevron','Chevron feature wall','bold','wall','chevron',0x947052,.52,.16),
];
const floor=[
  finish('oat','Nordic oak · 24 cm','minimal','floor','plank',0xd3b994,1.92,.24),
  finish('oak','Brushed oak · 18 cm','warm','floor','plank',0xbe996e,1.8,.18),
  finish('farm','Farmhouse pine · 28 cm','country','floor','plank',0xaa8053,2.22,.28),
  finish('walnut','American walnut · 15 cm','classic','floor','plank',0x825839,1.5,.15),
  finish('smoke','Smoked oak · 22 cm','loft','floor','plank',0x705746,1.75,.22),
  finish('cross','Diagonal ash','natural','floor','diagonal',0xbfa17f,1.2,.15),
  finish('parquet','Oak herringbone · 9 × 45','classic','floor','herring',0xb38a60,.45,.09),
  finish('blond','Blonde herringbone · 12 × 72','warm','floor','herring',0xd1b38e,.72,.12),
  finish('chestnut','Chestnut herringbone','country','floor','herring',0x906342,.49,.07),
  finish('chevron','Parisian chevron','classic','floor','chevron',0xc4a078,.54,.11),
  finish('espresso','Smoked chevron','bold','floor','chevron',0x624938,.62,.155),
  finish('basket','Oak basket weave','classic','floor','basket',0xad855f,.36,.09),
  finish('versailles','Versailles oak · 1 m','classic','versailles','versailles',0xc29a70,1),
  finish('cork','Natural cork · 60 × 30','natural','cork','cork',0xc79866,.6,.30),
  finish('sand','Sand limestone · 90 cm','med','stone','sand',0xd9cbb5,.9,.9),
  finish('cream','Limestone · offset courses','natural','stone','blocks',0xd8ccb9,.86,.43),
  finish('travertine','Travertine · cross grain','med','stonework','vein',0xd6c4a5,1.2,.6),
  finish('basalt','Honed basalt · 60 cm','loft','stonework','sand',0x575855,.6,.6),
  finish('pearl','Pearl porcelain · 120 cm','minimal','ceramic','tiles',0xe4dfd4,1.2,1.2),
  finish('grey','Dove porcelain · 80 cm','minimal','ceramic','tiles',0xbdbbb6,.8,.8),
  finish('concrete','Continuous concrete','loft','facade','lime',0xa4a39c),
  finish('calacatta','Calacatta · large slabs','classic','slab','marble',0xeae6df,1.2,1.2,0x928677),
  finish('nero','Nero · cream vein','bold','slab','marble',0x393a39,.86,.86,0xd1c2aa),
  finish('chips','Ivory terrazzo','warm','floor','terrazzo',0xd8cfc0,.6,.6,0x805f49),
  finish('aggregate','Salt & pepper terrazzo','loft','floor','terrazzo',0x85827e,.94,.94,0xece4d8),
  finish('cotto','Handmade terracotta','med','ceramic','zellige',0xb8704f,.25,.25),
  finish('check','Black & ivory check','classic','floor','checker',0xede3d3,.32,.32,0x393836),
  finish('olive','Olive & cream check','country','floor','checker',0xeee2ca,.24,.24,0x818469),
  finish('cabs','Octagons with cabochons','classic','floor','octagon',0xeee5d4,.31,.31,0x404143),
  finish('inlay','Ivory & ink · double border','bold','inlay','inlay',0xeee8df,.4,.4,0x343333),
  finish('indigo','Indigo cement stars','bold','floor','star',0xede5d7,.2,.2,0x485f74),
  finish('petal','Clay encaustic tiles','med','floor','star',0xebe1ce,.25,.25,0xac6955),
  finish('hex','Chalk hexagons','natural','floor','hex',0xe2dacb,.18,.18),
];

export type Division='clear'|'pair'|'tall'|'thirds'|'top'|'fan'|'ladder'|'cross'|'french'|'fine'|'prairie'|'deco'|'diamond'|'arch'|'roundels'|'medallion'
  |'border'|'bullseye'|'kite'|'gothic'|'craftsman'|'artisan'|'victorian';
export interface Frame extends Choice {division:Division;bar:number}
const frame=(id:string,name:string,family:Family,division:Division,mm:number,color:number,source:Source='window',wood=false):Frame=>
  ({id,name,family,division,bar:mm/1000,sample:sample(wood?'veneer':'brushed',color),source});
const frames=[
  frame('slim','Slim black · uninterrupted','minimal','clear',15,0x242524,'glazing'),
  frame('bronze','Bronze · uninterrupted','warm','clear',23,0x836344,'glazing'),
  frame('white','White · uninterrupted','minimal','clear',28,0xf0ece2,'glazing'),
  frame('pair','Steel · equal pair','minimal','pair',24,0x303131),
  frame('tall','Black · tall lights','loft','tall',21,0x232425),
  frame('triptych','Oak · three lights','natural','thirds',34,0xaa7d4c,'window',true),
  frame('top','Steel · high transom','loft','top',22,0x2c2b28),
  frame('fan','Ivory · divided transom','classic','fan',27,0xf2eee4),
  frame('ladder','Bronze · horizontal bands','warm','ladder',18,0x785839),
  frame('cross','Sage · four lights','country','cross',32,0x859182),
  frame('oak','Oak · divided cross','med','cross',39,0xa47950,'window',true),
  frame('belgian','Belgian steel grid','loft','french',19,0x272829),
  frame('paris','Paris · white French','classic','french',28,0xf4f0e8),
  frame('olive','Olive French grid','country','french',26,0x586552),
  frame('fine','Fine black atelier','loft','fine',13,0x2c2b28),
  frame('prairie','Prairie perimeter','classic','prairie',18,0x403c38),
  frame('deco','Brass · stepped corners','bold','deco',15,0xa27a4c),
  frame('diamond','Leadlight diamonds','classic','diamond',14,0x48423a),
  frame('arch','Arched sunburst','classic','arch',21,0x383431,'fanlight'),
  frame('roundels','Oak · roundel transom','country','roundels',18,0x946b49,'roundels',true),
  frame('medallion','Black iron · medallion','classic','medallion',19,0x212224,'medallion'),
  frame('border','Prairie ladder · oak','warm','border',26,0xa37b50,'casement',true),
  frame('bullseye','Brass · bullseye','classic','bullseye',18,0x967346,'casement'),
  frame('kite','Diamond bullseye','bold','kite',17,0x363836,'casement'),
  frame('gothic','Gothic · twin curves','classic','gothic',22,0x45433f,'casement'),
  frame('craftsman','Craftsman · shallow arch','country','craftsman',28,0xe6dfcd,'casement'),
  frame('artisan','Artisan · offset diagonals','bold','artisan',19,0x353637,'casement'),
  frame('victorian','Victorian · faceted lights','classic','victorian',17,0x344f44,'casement'),
];
export const oak=sample('veneer',0xbd9463),stainless=sample('brushed',0xbfc0bd);
const ash=sample('veneer',0xd3b692),nut=sample('veneer',0x785137);
const espresso=sample('veneer',0x4a382f),coal=sample('paint',0x353638),linen=sample('paint',0xe9e1d5);
const paint=(color:number)=>sample('paint',color);
export interface Entrance extends Choice {style:DoorStyle;tone:DoorFinish}
const entry=(id:string,name:string,family:Family,style:DoorStyle,tone:DoorFinish,sample:Sample):Entrance=>
  ({id,name,family,style,tone,sample,source:'door'});
const entries=[
  entry('oak','Oak · steel inlay','warm','modern','oak',oak),
  entry('carbon','Charred · flush','minimal','modern','charred',sample('veneer',0x3d3934)),
  entry('white','Porcelain · flush','minimal','modern','white',paint(0xf2f0ea)),
  entry('nut','Walnut · raised fields','classic','paneled','walnut',nut),
  entry('ox','Oxblood · brass pull','bold','paneled','oxblood',paint(0x6c2c27)),
  entry('sage','Sage · six lights','country','rustic','sage',paint(0x8c9a84)),
  entry('barn','Oak planks · strap hinges','country','rustic','oak',oak),
  entry('black','Black · satin lights','loft','glazed','black',paint(0x26282a)),
  entry('petrol','Petrol · satin lights','bold','glazed','petrol',paint(0x2f505a)),
  entry('glass','Walnut · divided glass','med','glazed','walnut',nut),
];
export type LeafProfile='flush'|'panel'|'beaded'|'inlay'|'fluted'|'frosted'|'reeded';
export interface RoomDoor extends Choice {profile:LeafProfile}
const leaf=(id:string,name:string,family:Family,profile:LeafProfile,sample:Sample,source:Source='door'):RoomDoor=>({id,name,family,profile,sample,source});
const doors=[
  leaf('milk','Milk · seamless','minimal','flush',linen),
  leaf('ash','Pale ash · flush','natural','flush',ash),
  leaf('ink','Ink · recessed','loft','panel',coal),
  leaf('paris','Chalk · two fields','classic','panel',paint(0xf5f0e4)),
  leaf('sage','Sage · beaded','country','beaded',paint(0x93a08a)),
  leaf('walnut','Walnut · beaded','classic','beaded',nut),
  leaf('oak','Oak · metal lines','warm','inlay',oak),
  leaf('blue','Midnight · metal lines','bold','inlay',paint(0x34445c)),
  leaf('rib','Walnut · fluted','warm','fluted',sample('rib',0x876043,.031,2.6)),
  leaf('sand','Dune · fluted','med','fluted',sample('rib',0xdcc8ae,.043,2.6)),
  leaf('satin','Oak frame · satin glass','natural','frosted',oak,'glassdoor'),
  leaf('reeded','Graphite · reeded glass','loft','reeded',coal,'glassdoor'),
];
export type Profile='slab'|'shaker'|'slim'|'reeded'|'cane'|'glazed';
export interface Cabinet extends Choice {profile:Profile;island:Sample;insert?:Sample}
const cane=sample('cane',0xc7a16d,.014,.014,0x57402c);
const kitchen=(id:string,name:string,family:Family,profile:Profile,sample:Sample,island:Sample,source:Source=profile==='shaker'?'kitchen':'modern'):Cabinet=>
  ({id,name,family,profile,sample,island,source,insert:profile==='cane'?cane:undefined});
const kitchens=[
  kitchen('nordic','Chalk & white oak','minimal','slab',paint(0xf2efe7),ash),
  kitchen('latte','Putty & walnut','warm','slab',paint(0xc4ae95),nut),
  kitchen('graphite','Graphite & espresso','loft','slab',coal,espresso),
  kitchen('oak','Continuous oak','natural','slab',oak,oak),
  kitchen('peach','Dusty peach & ash','bold','slab',paint(0xd5a080),ash),
  kitchen('walnut','Dark walnut & linen','warm','slab',nut,linen),
  kitchen('farm','Sage farmhouse','country','shaker',paint(0x89947b),oak),
  kitchen('ivory','Ivory & chestnut','classic','shaker',linen,nut),
  kitchen('blue','Powder blue & oak','country','shaker',paint(0x9cb5c1),oak),
  kitchen('ink','Midnight brasserie','classic','shaker',paint(0x35425b),espresso),
  kitchen('olive','Olive & cream','med','shaker',paint(0x707455),linen),
  kitchen('sand','Sand micro-frame','warm','slim',paint(0xc2b199),ash),
  kitchen('grey','Pewter & black oak','loft','slim',paint(0x777673),espresso),
  kitchen('ox','Burgundy & walnut','bold','slim',paint(0x733f3b),nut),
  kitchen('white','Pearl thin-frame','classic','slim',paint(0xf4f1ea),linen),
  kitchen('flute','Reeded oak & ecru','natural','reeded',linen,oak),
  kitchen('mocha','Reeded smoked oak','warm','reeded',espresso,nut),
  kitchen('jade','Reeded jade & brass','bold','reeded',paint(0x406058),paint(0x406058)),
  kitchen('lagoon','Lagoon blue & oak','bold','slim',paint(0x366878),oak,'joinery'),
  kitchen('wicker','Natural cane & oak','natural','cane',oak,oak,'cane'),
  kitchen('reed','Forest frames & cane','country','cane',paint(0x364f49),paint(0x364f49),'cane'),
  kitchen('display','Spruce & oak · glass uppers','classic','glazed',paint(0x324a45),oak,'display'),
  kitchen('steel','Satin stainless steel','loft','slab',stainless,stainless,'steel'),
  kitchen('studio','Walnut & steel island','warm','slab',nut,stainless,'steel'),
  kitchen('forge','Blackened steel & oak','loft','slim',sample('brushed',0x464747),oak,'steel'),
];
const counters:Choice[]=[
  finish('snow','White quartz','minimal','worktop','sand',0xf3f0e8,0),
  finish('grey','Honed graphite','loft','worktop','sand',0x4b4b4a,0),
  finish('calacatta','Calacatta gold','classic','slab','marble',0xefece1,0,0,0xb49774),
  finish('arabescato','Arabescato','classic','slab','marble',0xe7e5dc,0,0,0x6c6863),
  finish('storm','Grey breccia','warm','slab','marble',0x928881,0,0,0xe8dccc),
  finish('nero','Nero Marquina','loft','slab','marble',0x323232,0,0,0xddd1c1),
  finish('verde','Verde Alpi','bold','slab','marble',0x34544d,0,0,0xd2c7ae),
  finish('ivory','Filled travertine','med','stonework','vein',0xceb89a,0),
  finish('confetti','Warm terrazzo','bold','floor','terrazzo',0xe0d5c2,0,0,0x94583f),
  finish('oak','Butcher block oak','country','kitchen','plank',0xb78854,1.5,.054),
  {id:'steel',name:'Brushed stainless worktop',family:'loft',source:'steel',sample:stainless},
];
export interface StairChoice extends Choice {construction:StairStyle;rail:Railing}
const stair=(id:string,name:string,family:Family,construction:StairStyle,rail:Railing,sample:Sample):StairChoice=>
  ({id,name,family,construction,rail,sample,source:rail==='slats'?'slats':'stairs'});
const basalt=sample('sand',0x565858,0),stone=sample('vein',0xd0bda3,0),cloud=sample('marble',0xe7e3d9,0,0,0x887f78);
const flights=[
  stair('mesh','Open ash · mesh','minimal','steel','mesh',ash),
  stair('stringer','Oak on steel · rods','warm','steel','bars',oak),
  stair('glass','Open walnut · glass','warm','steel','glass',nut),
  stair('black','Smoked treads · iron','loft','steel','iron',espresso),
  stair('stone','Floating stone · glass','med','steel','glass',stone),
  stair('mono','Black basalt · rods','loft','steel','bars',basalt),
  stair('chalk','Pale folded · glass','minimal','original','glass',linen),
  stair('paris','Marble · ironwork','classic','original','iron',cloud),
  stair('blue','Bluestone · ironwork','classic','original','iron',basalt),
  stair('honey','Honey oak · spindles','country','original','bars',oak),
  stair('nut','Walnut · ironwork','country','original','iron',nut),
  stair('travertine','Travertine · glass','natural','original','glass',stone),
  stair('concrete','Cement · mesh','loft','original','mesh',sample('lime',0x96948e)),
  stair('fins','Open oak · timber slats','natural','steel','slats',oak),
  stair('pale','Limestone · timber slats','warm','original','slats',stone),
];
export interface Seat extends Choice {chair:ArmchairStyle;sofa?:'bench'|'modular'}
const sofa=(id:string,name:string,family:Family,chair:ArmchairStyle,pattern:'boucle'|'weave'|'hide'|'leaves',color:number,sofa?:Seat['sofa']):Seat=>
  ({id,name,family,chair,sofa,sample:pattern==='leaves'?sample(pattern,color,.39,.46,0x455942):sample(pattern,color),source:sofa?'sofas':'seats'});
const seating=[
  sofa('linen','Flax · lounge chair','natural','upholstered','weave',0xcab99e),
  sofa('chalk','Chalk bouclé','minimal','upholstered','boucle',0xf4efdf),
  sofa('camel','Cognac · oak sling','warm','sling','hide',0xa46538),
  sofa('ink','Graphite leather','loft','upholstered','hide',0x434240),
  sofa('sage','Olive weave · oak sling','country','sling','weave',0x7f8a66),
  sofa('sea','French blue linen','classic','upholstered','weave',0x617892),
  sofa('russet','Terracotta bouclé','med','upholstered','boucle',0xae6042),
  sofa('wine','Merlot · oak sling','bold','sling','hide',0x683c3b),
  sofa('navy','Navy bouclé','classic','upholstered','boucle',0x2b405f),
  sofa('moss','Moss botanical linen','natural','upholstered','leaves',0xd4d2b9),
  sofa('bench','Walnut frame · bench seat','warm','sling','hide',0x975335,'bench'),
  sofa('modular','Low modular · oyster bouclé','minimal','upholstered','boucle',0xe4d7c6,'modular'),
];

interface Options {
  exterior:Choice;wall:Choice;floor:Choice;window:Frame;glazing:Frame;entry:Entrance;
  doors:RoomDoor;kitchen:Cabinet;counter:Choice;stairs:StairChoice;seating:Seat;
}
export type Category=keyof Options;
export type DesignChoice=Options[Category];
export const catalogue:{[K in Category]:readonly Options[K][]}={
  exterior,wall,floor,window:frames,glazing:frames,entry:entries,doors,kitchen:kitchens,counter:counters,stairs:flights,seating,
};
export const categories=Object.keys(catalogue) as Category[];
export const designCount=new Set(categories.flatMap<Choice>(k=>[...catalogue[k]])).size;
export type Scope=Id|'N'|'S';
const levels:Scope[]=['G','F','A','B'],wings:Scope[]=['N','S'];
export const sections:Record<Category,{title:string;search:string;scopes:readonly Scope[]}>={
  exterior:{title:'Exterior cladding',search:'חיפויי חוץ לבית פרטי',scopes:levels},
  wall:{title:'Interior walls',search:'חיפוי קירות פנים',scopes:levels},
  floor:{title:'Flooring',search:'סוגי ריצוף ופרקט',scopes:levels},
  window:{title:'Windows',search:'חלונות פרופילים וחלוקות',scopes:levels},
  glazing:{title:'Full-height glazing',search:'ויטרינות הזזה חלוקות בלגי',scopes:levels},
  entry:{title:'Entrance doors',search:'עיצוב דלתות כניסה לבית',scopes:['N','S','B']},
  doors:{title:'Interior doors',search:'סוגי דלתות פנים',scopes:levels},
  kitchen:{title:'Kitchen cabinets',search:'מטבחים חזיתות וארונות',scopes:wings},
  counter:{title:'Worktops',search:'משטחי שיש למטבח',scopes:wings},
  stairs:{title:'Stairs & railings',search:'עיצוב מדרגות פנים ומעקות',scopes:['G','F','B']},
  seating:{title:'Sofas & armchairs',search:'ספות כורסאות וריפוד',scopes:levels},
};
export type Styles=Partial<Record<Category,Partial<Record<Scope,string>>>>;
export function selected<K extends Category>(book:Styles,key:K,scope:Scope):Options[K]|undefined{
  const id=book[key]?.[scope];
  return id?catalogue[key].find(option=>option.id===id):undefined;
}
export function choose(book:Styles,key:Category,scope:Scope|'all',id?:string):Styles{
  const next={...book},picks={...book[key]},targets=sections[key].scopes;
  if(scope!=='all'&&!targets.includes(scope)||id!==undefined&&!catalogue[key].some(o=>o.id===id))
    throw new Error(`Unknown ${key} selection: ${scope} / ${id}`);
  for(const target of scope==='all'?targets:[scope]){
    if(id)picks[target]=id;else delete picks[target];
  }
  if(Object.keys(picks).length)next[key]=picks;else delete next[key];
  return next;
}
// Group matching scopes, always in display order. Only the differences from the base plan travel.
export function writeStyles(params:URLSearchParams,book:Styles){
  const parts:string[]=[];
  for(const key of categories){
    const byId=new Map<string,string>();
    for(const scope of sections[key].scopes){
      const id=book[key]?.[scope];
      if(id)byId.set(id,(byId.get(id)??'')+scope);
    }
    for(const [id,targets] of byId)parts.push(`${key}.${targets}.${id}`);
  }
  if(parts.length)params.set('styles',parts.join('~'));else params.delete('styles');
}
export function readStyles(params:URLSearchParams):Styles|null{
  const raw=params.get('styles'),book:Styles={};
  if(raw===null)return book;
  if(raw.length>1400||params.getAll('styles').length!==1)return null;
  for(const item of raw.split('~')){
    const [name,targets,id,extra]=item.split('.');
    const key=categories.find(k=>k===name);
    if(!key||!targets||extra!==undefined||!catalogue[key].some(o=>o.id===id))return null;
    const picks=book[key]??={};
    for(const code of targets){
      const scope=sections[key].scopes.find(s=>s===code);
      if(!scope||picks[scope])return null;
      picks[scope]=id;
    }
  }
  return book;
}
