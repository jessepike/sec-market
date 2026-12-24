/* These previews use the same local snapshot. Nothing in it reads or
   writes the reader's saved data. A reload restores the original scenario. */
;(() => {
  'use strict'
  const mode=new URLSearchParams(location.search).get('sample')
  if(!['1','first','free','pro','portfolio','quiet','contracts','risks'].includes(mode))return
  const through='2026-12-07'
  let list={
    id:'sample-core',name:'Core suppliers',ids:['okta','cyera','sailpoint','s1','fortinet'],
    groups:['leadership','funding'],
    rules:[{metric:'growth',op:'below',value:20,supplier:'sailpoint'}],
    renewals:{okta:'2027-03-01',s1:'2027-02-15',fortinet:'2027-03-15'},
    contracts:{
      okta:{auto:'yes',notice:60,leads:[30,60,90],basis:'notice'},
      s1:{auto:'no',leads:[30]},
      fortinet:{auto:'no',leads:[30,60]}
    }
  }
  // The portfolio exercise uses public names only. All dates, assignments,
  // agreements and decisions below are fictional and reset on a page reload.
  function portfolio(){
    const after=n=>new Date(Date.parse(D.date)+n*86400000).toISOString().slice(0,10)
    // Supplier, comparison candidate, days to renewal, notice period, export days.
    // Null means a fixed end date without auto-renewal.
    const agreements=[
      ['okta','ping-identity',35,30,30],
      ['crwd','msft-defender',49,30,40],
      ['s1','crwd',24,null,45],
      ['panw','checkpoint-sase',69,30,25],
      ['zscaler','cato',116,60,60],
      ['cyera','bigid',90,15,35],
      ['fortinet','panw',16,null,45],
      ['f5','akamai',75,60,60],
      ['sailpoint','okta',60,30,60],
      ['rubrik','cohesity',145,45,30],
      ['cloudflare','f5',152,30,60],
      ['tenable','qualys',196,60,45],
      ['rapid7','tenable',251,null,60],
      ['netskope','zscaler',205,90,60],
      ['proofpoint','mimecast',188,60,45],
      ['cyberark','beyondtrust',230,90,30],
      ['splunk','exabeam',280,60,45],
      ['varonis','cyera',294,30,60],
      ['wiz','orca',312,45,60],
      ['snyk','checkmarx',235,60,45],
      ['sophos','fortinet',344,null,45],
      ['veeam','rubrik',195,30,60],
      ['akamai','cloudflare',269,60,45],
      ['qualys','rapid7',304,90,60],
      ['armis','forescout',363,null,45]
    ]
    const tasks={
      okta:[['Procurement',2,'Request 15 more days of migration access.'],['Legal',4,'Confirm the address for written notice.']],
      crwd:[['Security',6,'Verify that the export includes the required records.']],
      s1:[['IT',5,'Confirm the migration team can start before the term ends.']],
      panw:[['Legal',14,'Check whether the draft covers deletion of backup copies.']],
      f5:[['Finance',-2,'Confirm the budget for the proposed extension.']],
      rubrik:[['Procurement',28,'Obtain the updated exit assistance schedule.']]
    }
    const outcomes={
      crwd:['renew','The previous migration window covered the plan.','stale'],
      s1:['pending','Waiting for the migration team to confirm availability.'],
      fortinet:['renew','The planned migration fits the draft access window.'],
      f5:['renegotiate','Ask for a shorter extension before committing funds.'],
      sailpoint:['exit','The team has budgeted for a migration.']
    }
    // These are invented buyer-side exceptions, never findings about a supplier.
    // Dates use the same calendar as the signed term and the notice deadline.
    const ciso='Maya Chen, CISO',privacy='Elena Park, Privacy Officer',cio='Jay Patel, CIO'
    const ops='Alex Rivera, Security Operations',it='Jordan Bell, IT',legal='Lena Kim, Legal'
    const resilience='Sam Ortiz, Recovery',data='Renee Hall, Privacy'
    const exceptions={
      okta:[{
        title:'15 days short for migration',exit:true,clause:'§12 Exit',signedOn:'2026-01-26',
        acceptedBy:ciso,reason:'We can begin the export while the service is active.',
        owner:ops,plan:'Test a full restore before relying on an early export.',
        progress:'First export complete. Full restore test pending.',evidence:'Dec 8 export log · 18,420 records',
        due:-8,review:2,verified:{on:after(-5),progress:'All exported records restored.',evidence:'Dec 17 restore log · 18,420 records matched'}
      }],
      panw:[{
        title:'Backup deletion needs confirmation',clause:'§8 Data return',signedOn:'2026-03-01',
        acceptedBy:privacy,reason:'Our team can verify deletion using a test tenant.',
        owner:data,plan:'Check the deletion receipt against the backup inventory.',
        progress:'Test tenant removed. Backup check pending.',evidence:'Dec 11 test deletion receipt',
        due:-5,review:12,verified:{on:after(-3),progress:'Backup inventory reconciled.',evidence:'Dec 19 privacy review · all test copies removed'}
      }],
      rubrik:[{
        title:'Recovery time untested at full volume',clause:'§4 Recovery',signedOn:'2026-05-16',
        acceptedBy:cio,reason:'The team can use a second recovery environment during the drill.',
        owner:resilience,plan:'Time a full recovery of the finance archive in isolation.',
        progress:'Small restore passed. Full drill pending.',evidence:'Dec 10 rehearsal log · 12 GB',
        due:-2,review:27,verified:{on:after(-1),progress:'Full drill met the four-hour target.',evidence:'Dec 21 recovery report · 3 h 42 min'}
      },{
        title:'Exit assistance requires a separate order',clause:'Schedule B',signedOn:'2026-05-16',
        acceptedBy:ciso,reason:'We can prepare an order while the contract is active.',
        owner:legal,plan:'Confirm the order lead time with procurement.',progress:'Estimate requested.',
        evidence:'Procurement request 38',due:35,review:65
      }],
      cyera:[{
        title:'10 days short for migration',exit:true,clause:'§12 Exit',signedOn:'2026-03-22',
        acceptedBy:ciso,reason:'A parallel export can cover the first ten days.',
        owner:ops,plan:'Run a parallel export and reconcile the two inventories.',
        progress:'Inventory baseline captured.',evidence:'Dec 18 inventory log',due:18,review:30
      }],
      zscaler:[{
        title:'Service credits require a written claim',clause:'§5 Service levels',signedOn:'2026-04-17',
        acceptedBy:cio,reason:'IT can retain independent availability logs.',
        owner:it,plan:'Test the claim process with a sample outage record.',
        progress:'Claim template prepared.',evidence:'IT playbook · revision 2',due:15,review:40
      }],
      cloudflare:[{
        title:'Secondary contact missing from the escalation list',clause:'§3 Support',signedOn:'2026-05-23',
        acceptedBy:ciso,reason:'The incident desk can route calls while we test a backup.',
        owner:ops,plan:'Run an after-hours call with the backup contact.',
        progress:'Contact nominated.',evidence:'Operations roster · December',due:24,review:45
      }],
      tenable:[{
        title:'Annual assurance report arrives after audit',clause:'§9 Assurance',signedOn:'2026-07-06',
        acceptedBy:privacy,reason:'An interim letter can cover the review period.',
        owner:legal,plan:'Collect an interim assurance letter for the audit.',
        progress:'Audit dates confirmed.',evidence:'Audit schedule · March',due:44,review:58
      }],
      rapid7:[{
        title:'Manual archive handoff',clause:'§6 Records',signedOn:'2026-08-30',
        acceptedBy:cio,reason:'The records team can verify each batch.',
        owner:it,plan:'Reconcile the archive against the transfer log.',
        progress:'First batch prepared.',evidence:'Archive inventory · batch 1',due:40,review:67
      }],
      netskope:[{
        title:'Regional storage needs a separate instruction',clause:'§7 Storage',signedOn:'2026-07-15',
        acceptedBy:privacy,reason:'The pilot uses sample data until the region is confirmed.',
        owner:data,plan:'Verify the selected region before onboarding real accounts.',
        progress:'Pilot accounts created.',evidence:'Pilot checklist · phase 1',due:8,review:19
      }],
      cyberark:[{
        title:'15 days short for migration',exit:true,clause:'§12 Exit',signedOn:'2026-08-09',
        acceptedBy:ciso,reason:'An early handoff is possible with a second administrator.',
        owner:it,plan:'Rehearse the handoff with the backup administrator.',
        progress:'Test account ready.',evidence:'Handoff checklist · December',due:50,review:70
      }],
      splunk:[{
        title:'Retention ends before annual reconciliation',clause:'§11 Retention',signedOn:'2026-09-28',
        acceptedBy:privacy,reason:'We can retain a separate copy for the audit.',
        owner:data,plan:'Validate a quarterly archive against the retention schedule.',
        progress:'Retention schedule approved.',evidence:'Records policy · December',due:31,review:46
      }],
      veeam:[{
        title:'Recovery support limited to business hours',clause:'§3 Support',signedOn:'2026-07-05',
        acceptedBy:cio,reason:'Our internal team covers the overnight shift.',
        owner:resilience,plan:'Test the recovery checklist with the night shift.',
        progress:'Walkthrough scheduled.',evidence:'January shift plan',due:21,review:56
      }]
    }
    // The quiet visit changes only the review history, never the terms,
    // reminder settings, supplier roster or underlying market records.
    const answers=mode==='quiet'?{
      okta:['The migration plan allows an early start, so 30 days after expiry is enough.',
        'The draft lists the registered office for written notice.'],
      crwd:['The test export includes the full audit history.'],
      s1:['The migration team has capacity two weeks before the term ends.'],
      panw:['The draft includes backup copies in the deletion clause.'],
      f5:['The budget covers the extension at the current price.'],
      rubrik:['The draft lists exit assistance in schedule B.']
    }:{}
    if(mode==='quiet')Object.assign(outcomes,{
      okta:['renew','The plan starts exports 15 days before the end of the term.'],
      crwd:['renew','An early export covers the five days outside the access window.'],
      s1:['renew','The team has time to migrate within the planned window.'],
      panw:['renew','The plan allows 20 days of migration before the term ends.'],
      zscaler:['renew','The export window covers the planned migration.'],
      cyera:['renew','The plan includes ten days of preparation before expiry.'],
      f5:['renew','The extension fits the budget.'],
      sailpoint:['renew','The team has budget for another term.']
    })
    list={id:'sample-portfolio',name:'Security suppliers',ids:[],renewals:{},contracts:{},
      groups:['leadership','funding'],rules:[]}
    return agreements.map(([id,peer,until,notice,days])=>{
      list.ids.push(id)
      list.renewals[id]=after(until)
      list.contracts[id]={auto:notice===null?'no':'yes',notice,leads:[30,60,90],basis:notice===null?'renewal':'notice'}
      const risks=(exceptions[id]||[]).map(({clause,due,review,verified,...risk})=>({
        ...risk,acceptedOn:risk.signedOn,source:'Fictional signed agreement · '+clause,
        mitigationDue:after(due),reviewOn:after(review),verified:mode==='quiet'?verified:null
      }))
      return {id,peer,days,need:45,outcome:outcomes[id],answers:answers[id],risks,
        tasks:(tasks[id]||[]).map(([owner,offset,ask])=>({supplier:id,owner,due:after(offset),ask}))}
    })
  }
  const drafts=['portfolio','quiet'].includes(mode)?portfolio():null
  const records=new Map(['first','contracts','risks'].includes(mode)?[]:[
    ['pulse-2030-watch-v1',JSON.stringify({lists:[list],selected:list.id})],
    ['pulse-2030-visit-v1',JSON.stringify({at:through+'T12:00:00Z',through,
      ids:D.feed.filter(event=>event.date<=through).map(event=>event.id)})]
  ])
  window.pulseSample={enabled:true,drafts,mode:mode==='1'?'free':mode,today:mode==='risks'?'2027-06-15':D.date,storage:{
    getItem:key=>records.get(key)??null,
    setItem:(key,value)=>records.set(key,value),
    removeItem:key=>records.delete(key)
  }}
})()
