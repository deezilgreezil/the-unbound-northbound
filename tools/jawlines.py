"""One jaw each. cheek width below the ear, corner of the jaw (width, height), half width of the chin's flat, how far its corners sit up, how rounded each corner is, chin longer.
Widths are parts of the face's half width at the cheekbones. Small rounding is a square jaw, large is a round one."""
def j(ck,cw,cy,ch,cut=.24,cc=.5,base=2.5,drop=0.,full=3.2): return dict(full=full,cheek=ck,corner=(cw,float(cy)),chin=ch,cut=cut,ccut=cc,base=base,drop=drop)
JAWS=dict(
 sarah=j(.79,.715,100,.27,.40,.66,full=3.8), samuel=j(.86,.785,98,.31,.48,.80,5,full=4.8), moses=j(.79,.755,103,.34,.18,.45,drop=3), jeremiah=j(.82,.79,102,.36,.16,.40), dinah=j(.86,.785,98,.32,.48,.78,4,full=4.6),
 esther=j(.755,.715,104,.30,.16,.45,drop=4), amos=j(.85,.83,104,.40,.12,.35), father=j(.81,.78,103,.37,.18,.42,drop=2), young=j(.83,.775,101,.35,.28,.55), ruth=j(.83,.80,102,.36,.20,.50),
 solomon=j(.85,.82,101,.38,.20,.45), kit=j(.84,.775,100,.36,.30,.60), ida=j(.89,.86,100,.38,.45,.75,5), abigail=j(.80,.735,102,.285,.26,.55), june=j(.87,.785,96,.28,.52,.85,6,full=5.2), lettie=j(.83,.75,100,.29,.40,.68,full=4),
 caleb=j(.80,.76,101,.33,.22,.50), hester=j(.775,.725,104,.30,.20,.50,drop=2), ruby=j(.81,.725,100,.27,.34,.62,full=3.6), gabriel=j(.77,.735,104,.31,.15,.42,drop=5), ned=j(.79,.75,103,.34,.20,.50), phillis=j(.86,.79,99,.34,.42,.72,full=4),
 cato=j(.80,.765,102,.34,.18,.45), scipio=j(.80,.76,104,.36,.16,.40,drop=4), nell=j(.82,.74,99,.275,.40,.68,full=4), candace=j(.80,.75,103,.30,.20,.48), sukey=j(.86,.78,97,.29,.48,.82,5,full=5), ambrose=j(.88,.86,103,.42,.14,.38),
 viney=j(.78,.73,102,.29,.26,.54), cyrus=j(.80,.745,101,.30,.28,.55,drop=2), royal=j(.84,.82,104,.39,.12,.35), tobias=j(.83,.79,101,.36,.22,.50), dovie=j(.88,.835,99,.36,.42,.70,4), amelia=j(.785,.72,102,.28,.30,.58),
 hiram=j(.86,.83,101,.39,.25,.50), theo=j(.86,.785,98,.31,.44,.76,5,full=4.6),
 rusk=j(.83,.82,106,.41,.08,.30,drop=4), overseer=j(.81,.77,102,.34,.16,.42), overseer_b=j(.84,.80,100,.37,.25,.50), overseer_c=j(.80,.755,102,.34,.22,.50), overseer_d=j(.80,.77,104,.36,.16,.40,drop=4),
 crowe=j(.765,.735,106,.33,.08,.34,drop=4), ashcroft=j(.785,.75,105,.35,.12,.40,drop=2), eternal=j(.79,.77,107,.37,.08,.34,drop=4), whitmore=j(.83,.77,98,.33,.40,.70), voss=j(.81,.785,104,.37,.12,.38), ironbound=j(.86,.85,105,.42,.10,.35),
 beaumont=j(.80,.76,102,.32,.15,.42), collector=j(.745,.71,104,.29,.14,.42,drop=4), gent=j(.87,.85,102,.37,.35,.60,4), gent_b=j(.79,.75,103,.33,.16,.44), gent_c=j(.84,.80,100,.38,.28,.52), lady=j(.80,.715,99,.265,.38,.65,full=3.8), lady_b=j(.85,.76,99,.30,.44,.72,4,full=4.4),
 steward=j(.80,.755,101,.33,.20,.50), steward_b=j(.84,.80,102,.37,.18,.44), steward_c=j(.80,.765,104,.36,.16,.44,drop=2), steward_d=j(.86,.80,98,.34,.40,.68,4), shepherd=j(.79,.77,106,.38,.10,.38,drop=4),
 brother=j(.80,.76,102,.34,.20,.48), brother_b=j(.85,.82,103,.39,.14,.38), brother_c=j(.785,.755,105,.36,.14,.42,drop=3), brother_d=j(.84,.785,101,.36,.28,.54), sister=j(.79,.72,100,.27,.32,.62), sister_b=j(.87,.79,98,.33,.48,.78,5,full=4.6), sister_c=j(.77,.73,104,.30,.20,.50,drop=2), sister_d=j(.83,.765,101,.31,.26,.56),
 tablea=j(.86,.82,102,.38,.22,.50,3,full=3.6), tableb=j(.84,.80,99,.34,.35,.60), enforcer=j(.85,.835,105,.41,.10,.34), enforcer_b=j(.82,.80,103,.38,.20,.45), enforcer_c=j(.88,.86,102,.41,.22,.45,3), huntsman=j(.82,.80,105,.39,.10,.35,drop=3), warden=j(.90,.88,105,.45,.10,.32),
 hollow_a=j(.75,.72,103,.31,.16,.42), hollow_a2=j(.81,.79,103,.37,.16,.40), hollow_a3=j(.74,.705,101,.29,.22,.50,drop=4), hollow_b=j(.78,.72,101,.28,.26,.54), hollow_b2=j(.84,.77,99,.32,.36,.62,full=4), hollow_b3=j(.81,.73,100,.28,.34,.60),
 ida_b=j(.82,.735,100,.275,.40,.68,full=4), ida_c=j(.775,.735,104,.30,.18,.46), ida_d=j(.88,.84,98,.35,.50,.80,5), solomon_b=j(.80,.765,101,.33,.24,.50), solomon_c=j(.80,.77,103,.36,.16,.42), solomon_d=j(.83,.78,101,.35,.30,.56))
for n_ in 'sarah samuel dinah esther young ruth ida abigail june lettie hester ruby phillis nell candace sukey viney dovie amelia theo lady lady_b sister sister_b sister_c sister_d hollow_b hollow_b2 hollow_b3 ida_b ida_c ida_d'.split(): JAWS[n_]['own']=0.
for n_,v_ in JAWS.items():      # set by eye after seeing them bowed and straight on
    if v_.get('own',1): v_['corner']=(v_['corner'][0]-.022,v_['corner'][1]); v_['chin']-=.018
    elif n_ in ('samuel','june','sukey','theo','dinah'): v_['corner']=(v_['corner'][0]-.015,v_['corner'][1])
