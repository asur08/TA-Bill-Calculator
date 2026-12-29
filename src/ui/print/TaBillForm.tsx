/**
 * The office's printed form, "दौरे के लिए यात्रा भत्ता बिल / Travelling Allowance Bill for Tour":
 * Part A (items 1 to 12, for the officer), Part B (for the Bill Section, filled with the worked-out figures),
 * and the certificates page. Layout only: every figure comes from `taForm`.
 */
import type { ReactNode } from 'react'
import { formatRupees, type Claim, type ClaimResult } from '../../rules'
import { taForm } from './taForm'

interface Props {
  claim: Claim
  result: ClaimResult
}

const NA = 'N.A.'
export const DIFFERS = '† differs from team trip'
const Blank = () => <span className="fill" aria-hidden="true" />

function Item({ n, hi, en, children }: { n: string; hi: string; en: string; children?: ReactNode }) {
  return (
    <div className="item">
      <span className="item-n">{n}</span>
      <span className="item-label"><span lang="hi">{hi}</span> {en}</span>
      <span className="item-value">{children}</span>
    </div>
  )
}

function Sub({ n, hi, en, children }: { n: string; hi?: string; en: string; children?: ReactNode }) {
  return (
    <div className="sub-item">
      <span className="item-n">{n}</span>
      <span className="item-label">{hi && <><span lang="hi">{hi}</span><br /></>}{en}</span>
      <span className="item-value">{children}</span>
    </div>
  )
}

function Money({ p }: { p: number }) {
  return <span className="amount">{formatRupees(p)}</span>
}

function Signature({ hi, en }: { hi?: string; en: string }) {
  return (
    <div className="signature">
      <span className="sign-line" />
      <p>{hi && <span lang="hi">{hi} </span>}{en}</p>
    </div>
  )
}

export function TaBillForm({ claim, result }: Props) {
  const f = taForm(claim, result)
  const o = claim.officer
  const b = f.partB

  return (
    <div className="ta-form">
      {/* ---------- Page 1: Part A, items 1 to 5 ---------- */}
      <section className="ta-page" aria-labelledby="parta-h">
        <p className="sub-bill"><span lang="hi">उप बिल सं.</span> Sub Bill No <Blank /></p>
        <h1 className="form-title"><span lang="hi">दौरे के लिए यात्रा भत्ता बिल</span> Travelling Allowance Bill for Tour</h1>
        <p className="centre small" lang="hi">नोट: यह बिल दो प्रतियों में भरा जाये-एक प्रति अदायगी के लिए और दूसरी कार्यालय प्रति के लिए</p>
        <p className="centre small">Note: This bill should be prepared in duplicate-one for payment and the other as office copy</p>
        <h2 id="parta-h" className="centre part"><span lang="hi">भाग क</span> PART-A</h2>
        <p className="centre bold">(<span lang="hi">सरकारी कर्मचारी द्वारा भरा जाये</span> To be filled up by the Government Servant)</p>

        <Item n="1" hi="नाम" en="Name">{o.name}</Item>
        <Item n="2" hi="पदनाम" en="Designation">{o.designation}</Item>
        <Item n="3" hi="वेतन" en="Pay">{`${formatRupees(o.basicPay)} (Level ${o.payLevel})`}</Item>
        <Item n="4" hi="मुख्यालय" en="Head quarters">{o.headquarters}</Item>
        <Item n="5" hi="किए गए यात्रा के विवरण और प्रयोजन" en="Detail and purpose of journey (s) performed" />

        <table className="grid-table journeys-table" aria-label="Detail and purpose of journey(s) performed">
          <thead>
            <tr>
              <th colSpan={2}><span lang="hi">प्रस्थान</span> Departure</th>
              <th colSpan={2}><span lang="hi">आगमन</span> Arrival</th>
              <th rowSpan={2}><span lang="hi">यात्रा के साधन और श्रेणी</span> Mode of Travel and class of Accommodation</th>
              <th rowSpan={2} colSpan={2}><span lang="hi">अदा किया गया किराया</span> Fare Paid</th>
              <th rowSpan={2}><span lang="hi">सड़क मार्ग के लिए दूरी किमी में</span> Distance in kms for road mileage</th>
              <th rowSpan={2} colSpan={2}><span lang="hi">ठहरने कि अवधि</span> Duration of halt</th>
              <th rowSpan={2}><span lang="hi">यात्रा का प्रयोजन</span> Purpose of Journey</th>
            </tr>
            <tr>
              <th><span lang="hi">तारीख व समय</span> Date and Time</th>
              <th><span lang="hi">कहाँ से</span> From</th>
              <th><span lang="hi">तारीख व समय</span> Date and Time</th>
              <th><span lang="hi">कहाँ तक</span> To</th>
            </tr>
            <tr className="col-numbers">
              <th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th colSpan={2}>6</th><th>7</th><th colSpan={2}>8</th><th>9</th>
            </tr>
            <tr className="col-units">
              <th /><th /><th /><th /><th /><th>Rs</th><th>Ps</th><th /><th>Days</th><th>Hrs</th><th />
            </tr>
          </thead>
          <tbody>
            {f.rows.map((r, i) => (
              <tr key={i}>
                <td>{r.departure}{r.differs && ' †'}{r.reporting && <><br /><span className="small">Reporting {r.reporting}</span></>}</td>
                <td>{r.from}</td>
                <td>{r.arrival}</td>
                <td>{r.to}</td>
                <td>{r.mode}{r.pnr && <><br /><span className="small">PNR / Ticket {r.pnr}</span></>}</td>
                <td className="num">{r.fare?.rs}</td>
                <td className="num">{r.fare?.ps}</td>
                <td className="num">{r.km}</td>
                <td className="num">{r.halt ? String(r.halt.days) : ''}</td>
                <td className="num">{r.halt ? String(r.halt.hours) : ''}</td>
                <td>{r.purpose}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {f.rows.some((r) => r.differs) && <p className="small">{DIFFERS}</p>}
      </section>

      {/* ---------- Page 2: items 6 to 9 ---------- */}
      <section className="ta-page" aria-label="Part A, items 6 to 9">
        <Item n="6" hi="यात्रा के साधन" en="Mode of Journey" />
        <p className="mode-head">(i) <span lang="hi">वायु</span> AIR</p>
        <Sub n="(a)" hi="विनिमय वाऊचर का प्रबंध कार्यालय द्वारा किया गया था। हाँ / नहीं" en="Exchange voucher arranged by office yes/ No">{f.air ? 'Yes / No' : NA}</Sub>
        <Sub n="(b)" hi="टिकट/ विनिमय वाऊचर का प्रबंध किसने किया था।" en="Ticket/ Exchange voucher arranged by">{f.air ? (f.air.agents || <Blank />) : NA}</Sub>
        <p className="mode-head">(ii) <span lang="hi">रेल</span> RAIL</p>
        <Sub n="(a)" hi="क्या मेल/ एक्सप्रेस/ साधारण रेल से यात्रा किया था ?" en="Whether travelled by mail/ express/ ordinary train?">{f.rail ? <Blank /> : NA}</Sub>
        <Sub n="(b)" hi="क्या वापसी टिकट उपलब्ध था?" en="Whether return tickets available ?">{f.rail ? <Blank /> : NA}</Sub>
        <Sub n="(c)" hi="यदि हाँ तो क्या वापसी टिकट खरीद लिया गया था? यदि नहीं तो कारण बताएं।" en="If available, whether return ticket purchased ? If not state reasons.">{f.rail ? <Blank /> : NA}</Sub>
        <p className="mode-head">(iii) <span lang="hi">सड़क</span> ROAD</p>
        <Sub
          n=""
          hi="यात्रा के लिए उपयोग में लाये गए साधन जैसे सरकारी वाहन/ टैक्सी/ अन्य सार्वजनिक वाहन में एक सीट लेकर/ किसी सरकारी कर्मचारी के कार में सहभागिता जैसे भी विनिर्दिष्ट करें।"
          en="Mode of conveyance used i-e by Govt. Transport/ by taking a taxi, a single seat in a bus or other public conveyance/ by sharing with other Govt. servant in a car belonging to him or to a third person to be specified."
        >{f.roadModes ?? NA}</Sub>

        <Item n="7" hi="ठहरने के स्थान से अनुपस्थिति की तारीख" en="Date of absence from place of halt on account :" />
        <Sub n="(a)" hi="वै. छु /आ छु" en="R.H./ C.L."><Blank /></Sub>
        <Sub n="" hi="रविवार और छुट्टियों के दिन शिविर से अनुपस्थिति।" en="Not being actually in camp on Sunday and holidays."><Blank /></Sub>

        <Item
          n="8"
          hi="राज्य अथवा राज्य कोष से वित्त प्राप्त किसी संग़ठन द्वारा प्रदान किए गए मुफ्त भोजन और/ या आवास किन तारीखों को उपलब्ध था।"
          en="Dates on which free board and/ or lodging provided the state or any organisation financed by state funds:"
        />
        <Sub n="(a)" hi="केवल भोजन" en="Board only"><Blank /></Sub>
        <Sub n="(b)" hi="केवल आवास" en="Lodging only"><Blank /></Sub>
        <Sub n="(c)" hi="भोजन और आवास" en="Boarding & Lodging"><Blank /></Sub>

        <Item
          n="9"
          hi="निर्धारित टैरिफ पर भोजन और आवास प्रदान करने वाले होटल/ अन्य स्थापनाओं में ठहरने के मामले में दैनिक भत्ता से अधिक दावा करने पर होटल रसीदों के साथ दावा प्रस्तुत करें।"
          en="Particulars to be furnished along with hotel receipts etc., in cases where higher of by D.A is claimed for stay in hotel / other establishment providing board and/ lodging at scheduled tariffs."
        />
        <table className="grid-table" aria-label="Hotel stays: PERIOD OF STAY, name, daily rate of lodging, total amount paid">
          <thead>
            <tr>
              <th colSpan={2}><span lang="hi">ठहरने की अवधि</span> PERIOD OF STAY</th>
              <th rowSpan={2}><span lang="hi">हॉस्टल का नाम</span> Name of the Hostel</th>
              <th colSpan={2}><span lang="hi">आवास हेतु लगाए गए दैनिक दर</span> Daily rate of Lodging charged</th>
              <th colSpan={2}><span lang="hi">अदा किए गए कुल रकम</span> Total amount paid</th>
            </tr>
            <tr>
              <th><span lang="hi">कब से</span> from</th><th><span lang="hi">कब तक</span> To</th>
              <th>Rs</th><th>Ps</th><th>Rs</th><th>Ps</th>
            </tr>
          </thead>
          <tbody>
            {f.hotels.length === 0 && <tr><td colSpan={7} className="centre">Nil</td></tr>}
            {f.hotels.map((h, i) => {
              const rate = formatRupees(h.dailyRate).replace(/^Rs /, '').split('.')
              const total = formatRupees(h.total).replace(/^Rs /, '').split('.')
              return (
                <tr key={i}>
                  <td>{h.from}</td><td>{h.to}</td>
                  <td>{h.name}{h.differs && ' †'}{h.share && <><br /><span className="small">Own share: {h.share}</span></>}</td>
                  <td className="num">{rate[0]}</td><td className="num">{rate[1]}</td>
                  <td className="num">{total[0]}</td><td className="num">{total[1]}</td>
                </tr>
              )
            })}
            <tr>
              <td colSpan={3} className="right"><span lang="hi">कुल</span> Total</td>
              <td colSpan={2} />
              <td colSpan={2} className="num">{f.hotels.length > 0 ? formatRupees(f.hotelTotal) : ''}</td>
            </tr>
          </tbody>
        </table>
        {f.hotels.some((h) => h.differs) && <p className="small">{DIFFERS}</p>}
      </section>

      {/* ---------- Page 3: items 10 to 12 and the officer's signature ---------- */}
      <section className="ta-page" aria-label="Part A, items 10 to 12">
        <Item
          n="10."
          hi="यात्रा के विवरण जिसके लिए सरकारी कर्मचारी ने अपनी हकदार श्रेणी प्राप्त किया था।"
          en="Particulars of journey (s) for which higher class of accommodation than the one which the Govt. servant is entitled was used:"
        />
        <table className="grid-table" aria-label="Journeys in a higher class than entitled">
          <thead>
            <tr>
              <th rowSpan={2}><span lang="hi">तारीख</span> Date</th>
              <th colSpan={2}><span lang="hi">स्थान का नाम</span> Name of Place</th>
              <th rowSpan={2}><span lang="hi">यात्रा का साधन</span> Mode of conveyance</th>
              <th rowSpan={2}><span lang="hi">किस श्रेणी का हकदार है।</span> Class to which entitled</th>
              <th rowSpan={2}><span lang="hi">किस श्रेणी में यात्रा किया गया।</span> Class by which travelled</th>
              <th rowSpan={2}><span lang="hi">अदा किया गया भाड़ा</span> Fare paid</th>
            </tr>
            <tr><th><span lang="hi">कहाँ से</span> From</th><th><span lang="hi">कहाँ तक</span> To</th></tr>
          </thead>
          <tbody>
            {f.higherClass.length === 0 && <tr><td colSpan={7} className="centre">Nil</td></tr>}
            {f.higherClass.map((h, i) => (
              <tr key={i}>
                <td>{h.date}</td><td>{h.from}</td><td>{h.to}</td><td>{h.mode}</td><td>{h.entitled}</td><td>{h.travelled}</td>
                <td className="num">{formatRupees(h.fare)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small"><span lang="hi">यदि यात्रा सक्षम अधिकारी की स्वीकृति से उच्च श्रेणी में किया गया हो तो स्वीकृति की संख्या व तारीख का उल्लेख करें।</span></p>
        <p className="small">If the Journey(s) in higher class of accommodation has been performed with the approval of the competent authority, No &amp; date of sanction may be quoted. <Blank /></p>

        <Item n="11." hi="रेल से जुड़े स्थानों पर सड़क से किए गए यात्राओं के विवरण।" en="Details of journey(s) performed by road between places connected by rail:" />
        <table className="grid-table" aria-label="Road journeys between places connected by rail">
          <thead>
            <tr>
              <th rowSpan={2}><span lang="hi">तारीख</span> Date</th>
              <th colSpan={2}><span lang="hi">स्थान का नाम</span> Name of places</th>
              <th rowSpan={2}><span lang="hi">अदा किए गए भाड़ा</span> Fare paid</th>
            </tr>
            <tr><th><span lang="hi">कहाँ से</span> From</th><th><span lang="hi">कहाँ तक</span> To</th></tr>
          </thead>
          <tbody>
            {f.railConnectedRoad.length === 0 && <tr><td colSpan={4} className="centre">Nil</td></tr>}
            {f.railConnectedRoad.map((r, i) => (
              <tr key={i}><td>{r.date}</td><td>{r.from}</td><td>{r.to}</td><td className="num">{formatRupees(r.fare)}</td></tr>
            ))}
          </tbody>
        </table>

        <Item n="12." hi="प्राप्त किए गए यात्रा भत्ता, यदि हो।" en="Amount of T A advance if any drawn">{f.advance > 0 ? formatRupees(f.advance) : 'Nil'}</Item>
        <p className="certify"><span lang="hi">प्रमाणित किया जाता है कि ऊपर दिये गए विवरण मेरे जानकारी और विश्वास के अनुसार सही है।</span><br />
          Certified that the information, as given above is true to the best of my knowledge and belief.</p>
        <div className="sign-right"><Signature hi="सरकारी कर्मचारी का हस्ताक्षर" en="Signature of the Govt. Servant" /></div>
      </section>

      {/* ---------- Page 4: Part B, for the Bill Section ---------- */}
      <section className="ta-page" aria-labelledby="partb-h">
        <h2 id="partb-h" className="centre part"><span lang="hi">भाग बी</span> PART B</h2>
        <p className="centre">(<span lang="hi">बिल अनुभाग द्वारा भरा जाए</span> To be filled in the Bill Section)</p>
        {b.pending > 0 && (
          <p className="provisional">Provisional — {b.pending} {b.pending === 1 ? 'decision' : 'decisions'} pending: the lower figure is shown until the sanctioning authority decides.</p>
        )}
        <p><span lang="hi">यात्रा भत्ता के रूप में वास्तविक देय राशि इस प्रकार है।</span><br />
          The net entitlement on account of travelling allowance works out to <Money p={b.gross} /> as detailed below.</p>

        <div className="part-b-lines">
          <div className="pb-row"><span className="pb-n">(a)</span><span><span lang="hi">रेल/ वायु/बस/स्टीमर का किराया</span> Railways /Air/ Bus /Steamer fare</span><Money p={b.fares} /></div>
          <div className="pb-row">
            <span className="pb-n">(b)</span>
            <span>
              <span lang="hi">सड़क मील की दूरी</span> Road Mileage for {b.mileageKm > 0 ? b.mileageKm : <Blank />} Kms{' '}
              {b.mileageKm > 0 && (b.mileageRate !== null ? `@ ${formatRupees(b.mileageRate)} per Km` : '@ the rates in the Annexure')}
            </span>
            <Money p={b.mileage} />
          </div>
          <div className="pb-row"><span className="pb-n">(c)</span><span><span lang="hi">दैनिक भत्ता</span> Daily allowance</span><span /></div>
          {b.da.length === 0 && <div className="pb-row pb-indent"><span className="pb-n" /><span>Nil</span><Money p={0} /></div>}
          {b.da.map((d, i) => (
            <div key={i} className="pb-row pb-indent">
              <span className="pb-n">({['i', 'ii', 'iii', 'iv', 'v', 'vi'][i] ?? i + 1})</span>
              <span>{`${d.days} ${d.days === 1 ? 'day' : 'days'} @ ${formatRupees(d.rate)} per day`}</span>
              <Money p={d.amount} />
            </div>
          ))}
          <div className="pb-row"><span className="pb-n">(d)</span><span><span lang="hi">वास्तविक व्यय</span> Actual expenses (hotel and local taxi)</span><Money p={b.actual} /></div>
          <div className="pb-row pb-total">
            <span className="pb-n" />
            <span>
              <span lang="hi">कुल रकम</span> Gross Amount
              {b.grossExact !== b.gross && <span className="small">{` (${formatRupees(b.grossExact)} rounded to the rupee)`}</span>}
            </span>
            <Money p={b.gross} />
          </div>
          <div className="pb-row">
            <span className="pb-n">(e)</span>
            <span><span lang="hi">या।भ. अग्रिम का घटाया रकम यदि हो।</span> Less amount of TA advance if any, Drawn vide voucher No <Blank /> dated <Blank /></span>
            <Money p={b.advance} />
          </div>
          <div className="pb-row pb-total"><span className="pb-n" /><span><span lang="hi">शुद्ध राशि</span> Net Amount</span><Money p={b.net} /></div>
          <div className="pb-row"><span className="pb-n" /><span className="words">{b.netInWords}</span><span /></div>
        </div>

        <p>2&nbsp;&nbsp;The Expenditure is debitable to <Blank /></p>
        <p className="small"><span lang="hi">लिपिक का आध्याक्षर</span> initials of bill clerk.</p>
        <div className="signatures-3">
          <Signature en="Bill Clerk" />
          <Signature en="COUNTERSIGNED" />
          <Signature en="Signature of the Drawing and Disbursing Officer" />
        </div>
        <div className="signatures-1"><Signature en="(Signature of the Controlling Officer)" /></div>
      </section>

      {/* ---------- Page 5: the officer's certificates ---------- */}
      <section className="ta-page" aria-label="Certificates">
        <p className="bold"><span lang="hi">प्रमाणित किया जाता है कि</span> Certified that:</p>
        <ol className="certificates">
          <li><span lang="hi">मैंने मेल/ एक्सप्रेस गाड़ी में वास्तव में उसी दर्जे में यात्रा की है, जिसके लिए यात्रा भत्ता बिल में दावा किया है।</span> I actually traveled by Mail/Express Train by the class of accommodation as claimed in the T.A.Bill.</li>
          <li><span lang="hi">मैं उस अवधि के दौरान जिसके लिए दैनिक यात्रा भत्ते का दावा किया है, रविवार तथा अन्य छुट्टी के दिनों में संवैधानिक रूप से नहीं अपितु वास्तव में शिविर में उपासतीत था।</span> I was actually and not merely constructively in camp on Sundays and other holidays during the period for which daily allowance has been claimed.</li>
          <li><span lang="hi">ऐसे किसी भी दिन मैं आकस्मिक छुट्टी पर नहीं था, जिसके लिए मैं ने बिल मैं दैनिक भत्ता लगाया गया है।</span> I was not on casual leave on any day for which daily allowance has been charged in the Bill.</li>
          <li><span lang="hi">सड़क की दूरी जिसके लिए सड़क दूरी भत्ता लगाया गया है, मेरी जानकारी और विश्वास के अनुसार सही है।</span> The distance by the road for which road mileage allowance have been claimed is correct to the best of my knowledge and belief.</li>
          <li><span lang="hi">वे ठहराव जिनके संबंध में पूरा तथा अर्ध दैनिक भाता लगाया गया है, ठहराव के स्थानों पर कार्य निष्पादन के लिए आवश्यक हो गए थे।</span> The halts for which full and half daily allowance has been claimed were necessitated by the performance of the duty at the place of halts.</li>
          <li><span lang="hi">यह यात्रा जनहित में की गई है। सड़क दूरी भत्ते का दावा जिस यात्रा के संबंध में किया गया है, उसके लिए कोई भी सरकारी परिवहन का उपयोग नहीं किया गया है।</span> The journeys were performed in the interest of public service and no Government Transport was utilized for journeys for which road mileage has been claimed.</li>
          <li><span lang="hi">अनुपूरक नियमावली के नियम 45 में निर्धारित उच्च दरों पर सड़क दूरी भत्ते का दावा करके निश्चित दरों के किराये पर निश्चित स्थानों तक जाने वाली किसी भी सार्वजनिक वाहन में (स्टीमर सहित) एक सीट लेकर मैं ने ऐसी यात्रा नहीं की है। यह भी प्रमाणित करता हूँ कि अन्य किसी भी वाहन में उसका किराया या परिचालन व्यय दिये बिना यात्रा नहीं की है।</span> I did not perform road journeys for which mileage allowance has been claimed at the higher rate prescribed in Rule 25 of the supplementary Rule or taking a single seat in any public conveyance (including a steamer) plies regularly for hire between fixed points and charges fixed travels. I also certify that the journeys were not performed in any other vehicle with out payment of its hire charge incurring its running expense.</li>
          <li><span lang="hi">इंडियन एयरलाइन्स निगम से विनिमय आदेश द्वारा निवेदन करके अपनी हवाई यात्रा के टिकट लेने का उधार सुविधा का मैं ने लाभ उठाया है।</span> I availed myself of credit facilities for booking my Air passage with Indian Airlines Corporation by requesting through an exchange voucher.</li>
          <li><span lang="hi">मैंने निजी मोटर कार में जो यात्रा की थी वह जनहित मैं और समय बचाने के लिए आवश्यक थी।</span> The journey performed in own car was necessary in the public interest and to save time.</li>
        </ol>
        <div className="name-sign">
          <div>
            <p><span lang="hi">नाम</span> Name : {o.name}</p>
            <p><span lang="hi">पदनाम</span> Designation : {o.designation}</p>
          </div>
          <Signature hi="हस्ताक्षर" en="Signature" />
        </div>

        <p className="bold">10. <span lang="hi">प्रमाण पत्र</span> CERTIFICATE</p>
        <p>11. <span lang="hi">प्रमाणित करता हूँ कि मैं ने</span> Certified that I have</p>
        <div className="from-to">
          {[0, 1, 2, 3].map((i) => <p key={i}><span lang="hi">से</span> From <Blank /> <span lang="hi">तक</span> to <Blank /></p>)}
        </div>
        <p><span lang="hi">ठहरा जहां अनुसूचित टैरिफ पर बोर्डिंग और लॉजिंग कि व्यवस्था थी।</span><br />Stayed which provided boarding /lodging at the scheduled tariff.</p>
        <div className="name-sign">
          <div>
            <p><span lang="hi">नाम</span> Name : {o.name}</p>
            <p><span lang="hi">पदनाम</span> Designation : {o.designation}</p>
          </div>
          <Signature hi="हस्ताक्षर" en="Signature" />
        </div>
      </section>
    </div>
  )
}
