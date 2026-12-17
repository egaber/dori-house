import { useMemo } from 'react';
import { byId,eastReference } from './levels';
import { balances,eastBay,exchange,groundAreas } from './groundAreas';
import { bay,party } from './sketchStudy';

export function FootprintChanges(){
  return <g data-area-exchange="" pointerEvents="none">
    {([['Transferred to north',exchange.given,'accent'],...exchange.recovered.map(r=>['Returned to south',r,'success'] as const),
      ['Extra beside bedroom',exchange.roomExtension,'warning'],['New outdoor space',exchange.recessed,'text-muted']] as const)
      .map(([label,r,color],k)=><rect key={k} x={r.x} y={r.y} width={r.X-r.x} height={r.Y-r.y}
        stroke={`var(--cp-${color})`} strokeWidth=".045" fill={`var(--cp-${color})`} fillOpacity=".38">
        <title>{label} · {((r.X-r.x)*(r.Y-r.y)).toFixed(4)} m²</title>
      </rect>)}
    <path stroke="var(--cp-text)" strokeWidth=".06" strokeDasharray=".15 .1" fill="none"
      d={`M6.25 ${eastBay.front}H${eastBay.east}V${eastBay.door}H11.97 M${party.turn} ${eastBay.lower}H${eastBay.east}`}/>
    <path stroke="var(--cp-accent)" strokeWidth=".085" fill="none"
      d={`M0 ${party.main}H${party.turn}V${party.lower}H${bay.east}`}/>
    <g textAnchor="middle" fontSize=".37" fontWeight="650" fill="var(--cp-text)" stroke="var(--cp-surface)" strokeWidth=".09" paintOrder="stroke" transform="scale(1 -1)">
      <text x={(party.turn+eastBay.east)/2} y={.13-(party.lower+eastBay.lower)/2}>−74 cm</text>
      <text x={bay.east+1} y={-5.40}>+42 cm</text>
      <text x={(6.25+bay.east)/2} y={.59-bay.front}>+21 cm</text>
      <text x={(bay.east+11.97)/2} y={.13-(bay.door+eastBay.door)/2}>Porch</text>
    </g>
  </g>;
}

export function AreaComparison({openWest}:{openWest:boolean}){
  const study=useMemo(()=>eastReference&&{
    before:groundAreas(eastReference,openWest),after:groundAreas(byId.G,openWest),
  },[openWest]);
  if(!study)return null;
  const {before,after}=study;
  return <section className="areaComparison" aria-label="Ground floor areas">
    <span className="eyebrow">GROUND FLOOR · m²</span>
    {(['gross','clear'] as const).map(metric=>
      <table key={metric} aria-label={metric==='gross'?'Gross areas':'Clear floor areas'}>
        <thead><tr><th>{metric==='gross'?'Gross':'Clear'}</th><th>19 Nov</th><th>Sketch</th><th>Change</th></tr></thead>
        <tbody>{(['south','north','total'] as const).map(key=>{
          const a=before[metric][key],b=after[metric][key],delta=b-a;
          return <tr key={key}><th scope="row">{{south:'South',north:'North',total:'Both'}[key]}</th>
            <td>{a.toFixed(2)}</td><td>{b.toFixed(2)}</td><td>{Math.abs(delta)<.005?'0.00':`${delta>0?'+':''}${delta.toFixed(2)}`}</td>
          </tr>;
        })}</tbody>
      </table>)}
    <p>South gives up {balances.given.toFixed(4)} m² at the room and regains {balances.recovered.toFixed(4)} m² at the dining bay. Gross areas match to 0.01 m².</p>
    <details><summary>What is counted?</summary>
      <p>East entry · 19 Nov model vs. sketch. Exterior faces to the centre of the party wall. No paving, porch, decks or other floors.</p>
      <p>North gains the transferred strip and {balances.roomExtension.toFixed(4)} m² beside the room. The new entrance turns {balances.recessed.toFixed(4)} m² into outdoor space.</p>
      <p>Clear floor excludes full wall strips including thresholds, stair openings and the footprint of all flights and landings. West partition {openWest?'off':'on'} in both. No deduction for furniture, fittings or rails. Figures rounded separately, not statutory areas.</p>
    </details>
    <details><summary>Where is it tight?</summary>
      <p>With the original furniture, the gap from the island to the table is 97 cm, but only 65 cm to the chair backs. Enter the kitchen from the stair side. The bedroom window faces the approach.</p>
      <p>The shower room is 2.17 × 1.31 m. Its door opens into the lobby, which measures 1.00 m to the stair edge before the railing. Check circulation, privacy and the new exterior corners before choosing this option.</p>
    </details>
  </section>;
}
