/* Review prompts only. No alert, event, score or watchlist storage writes. */
;(() => {
  'use strict'
  let followUp=false
  function mount(host,list,before=null) {
    if(!window.pulseSample?.enabled || list.id!=='sample-core')return
    const okta=list.ids.includes('okta')
    if(!okta)followUp=false
    const panel=document.createElement('details')
    panel.id='security-signals'
    panel.className='room-detail security-sample'
    panel.innerHTML=`<summary>Security questions for renewal<span></span></summary>
      <p>Compare customer notice and evidence of fixes with your contract. These examples are excluded from alerts.</p>
      <div>
        ${okta?`<section>
          <h3>Okta disclosure · October 2023</h3>
          <p>Okta confirmed unauthorized access to its support system. Impact on your organization is unknown.</p>
          <nav aria-label="Historical Okta sources">
            <a target="_blank" rel="noopener noreferrer" href="https://sec.okta.com/articles/2023/11/unauthorized-access-oktas-support-case-management-system-root-cause/">Nov 3, 2023 analysis ↗</a>
            <a target="_blank" rel="noopener noreferrer" href="https://sec.okta.com/articles/october-security-incident-recommended-actions/">Nov 29, 2023 update ↗</a>
          </nav>
          <p><strong>Ask Okta</strong> · Can you document what changed and commit to a notification deadline?</p>
          <label><input type="checkbox">Flag this question for follow-up</label>
        </section>`:''}
        <section>
          <h3>Simulated advisory · Fictional gateway</h3>
          <p><strong>Ask the supplier</strong> · Does this affect our deployment? If so, when will you provide a fix and evidence that it worked?</p>
          <p><strong>Applicability unknown.</strong> One CVE appears in CISA’s Known Exploited Vulnerabilities (KEV) catalog in this scenario. It represents known exploitation elsewhere, unrelated to your suppliers.</p>
          <a target="_blank" rel="noopener noreferrer" href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog">CISA’s KEV catalog ↗</a>
        </section>
      </div>
      <p><strong>Unverified public reports</strong> · Hold for corroboration before treating a report as a confirmed incident.</p>`
    host.insertBefore(panel,before)
    if(okta){
      const mark=panel.querySelector('input')
      mark.checked=followUp
      const update=()=>{
        followUp=mark.checked
        panel.querySelector('summary span').textContent=followUp?' · Follow-up flagged':''
      }
      mark.addEventListener('change',update)
      update()
    }
  }
  window.securitySample={mount}
})()
