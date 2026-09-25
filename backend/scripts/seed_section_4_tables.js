const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

async function updateSection4() {
  console.log('1. Signing in to Supabase...');
  await signInUser();

  // Fetch current section contents to preserve existing figures
  const { data: currentSections } = await supabase
    .from('document_sections')
    .select('section_id, content')
    .eq('project_id', PROJECT_ID);

  const figureMap = {};
  (currentSections || []).forEach(s => {
    const figs = (s.content || '').match(/<figure[\s\S]*?<\/figure>/g);
    if (figs) figureMap[s.section_id] = figs;
  });

  const getFig = (secId, idx = 0) => {
    if (figureMap[secId] && figureMap[secId][idx]) {
      return figureMap[secId][idx];
    }
    return '';
  };

  const section4Updates = {
    // 4.1
    '4.1': `<p>The stakeholder needs are transformed into a set of stakeholder requirements which are captured in this StakeholderRS. This StakeholderRS is specified by the Business Analyst or Requirements Engineer (who is responsible for collecting, analyzing, clarifying, negotiating, documenting and structuring stakeholder requirements) with active participation of stakeholders from the business operational level of the acquirer.</p>
<p>The earlier sections of StakeholderRS are the same as Sections 3.2 to 3.6 of BusinessRS and therefore not repeated in StakeholderRS.</p>`,

    // 4.2
    '4.2': `<p>This section defines the operational requirements of the humanoid tourist guide system from the operational perspective of stakeholders, covering system processes, policies, operational constraints, operational modes and operational quality targets.</p>`,

    // 4.2.1
    '4.2.1': `<p>The following table captures the system processes mapped to the corresponding business processes defined in Section 3.7.1:</p>
<div class="table-caption">Table 4.2.1.1: System Processes Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 12%;">System Process ID</th>
      <th style="width: 22%;">Name</th>
      <th style="width: 46%;">Activity Sequence</th>
      <th style="width: 20%;">Business Process</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>SP-1.1</strong></td>
      <td><strong>Automated Site Mapping</strong></td>
      <td>
        <ol style="margin: 0; padding-left: 18px;">
          <li>Activate LiDAR/RTK-GPS</li>
          <li>Generate 3D point cloud</li>
          <li>Identify safety zones</li>
          <li>Validate connectivity</li>
          <li>Output deployment map</li>
        </ol>
      </td>
      <td><strong>BP-1.1</strong> Site Assessment</td>
    </tr>
    <tr>
      <td><strong>SP-1.2</strong></td>
      <td><strong>Personality Deployment</strong></td>
      <td>
        <ol style="margin: 0; padding-left: 18px;">
          <li>Receive content package</li>
          <li>Run cultural compliance check</li>
          <li>A/B test variants</li>
          <li>Push OTA update</li>
          <li>Monitor engagement</li>
        </ol>
      </td>
      <td><strong>BP-1.2</strong> Personality Configuration</td>
    </tr>
    <tr>
      <td><strong>SP-2.1</strong></td>
      <td><strong>Tour Initiation</strong></td>
      <td>
        <ol style="margin: 0; padding-left: 18px;">
          <li>Scan QR code</li>
          <li>Check queue</li>
          <li>Navigate to visitor</li>
          <li>Detect language</li>
          <li>Launch greeting protocol</li>
        </ol>
      </td>
      <td><strong>BP-2.1</strong> On-Demand Tour Activation</td>
    </tr>
    <tr>
      <td><strong>SP-2.2</strong></td>
      <td><strong>Dynamic Narration</strong></td>
      <td>
        <ol style="margin: 0; padding-left: 18px;">
          <li>Monitor engagement metrics</li>
          <li>Adjust content depth</li>
          <li>Insert interactive prompts</li>
          <li>Capture sentiment</li>
          <li>Log adaptations</li>
        </ol>
      </td>
      <td><strong>BP-2.2</strong> Adaptive Storytelling</td>
    </tr>
    <tr>
      <td><strong>SP-3.2</strong></td>
      <td><strong>Emotion Analytics</strong></td>
      <td>
        <ol style="margin: 0; padding-left: 18px;">
          <li>Process audiovisual streams</li>
          <li>Calculate enjoyment index</li>
          <li>Tag location data</li>
          <li>Generate attraction heatmap</li>
          <li>Flag critical feedback</li>
        </ol>
      </td>
      <td><strong>BP-3.2</strong> Sentiment Analysis</td>
    </tr>
  </tbody>
</table>
<p>The following shows an example of a system process visualized as a sequence of activities. The example is for the system process "SP-2.1 Tour Initiation":</p>
${getFig('4.2.1', 0)}`,

    // 4.2.2
    '4.2.2': `<p>The table below describes how business operational policies and rules will be addressed in functional requirements in the SystemRS and SoftwareRS:</p>
<div class="table-caption">Table 4.2.2.1: Operational Policies Implementation</div>
<table>
  <thead>
    <tr>
      <th style="width: 16%;">System Rule ID</th>
      <th style="width: 28%;">Business Policy</th>
      <th style="width: 56%;">Functional Requirement Implementation</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>SYS-POL-001</strong></td>
      <td>POL-001 Safety Distance Protocol</td>
      <td><strong>Safety Distance Enforcement:</strong> IF proximity sensor &lt;0.5m &rarr; STOP motors + activate alarm + send <code>ALERT_CODE_07</code> to ControlCenter</td>
    </tr>
    <tr>
      <td><strong>SYS-POL-002</strong></td>
      <td>POL-002 Queue Optimization</td>
      <td><strong>Queue Optimization:</strong> IF wait_time &gt; 15min &rarr; redirect to standby robot OR issue coupon_code via MobileApp</td>
    </tr>
    <tr>
      <td><strong>SYS-POL-003</strong></td>
      <td>POL-003 Content Adaptation</td>
      <td><strong>Age-Based Adaptation:</strong> CASE visitor_age: &lt;12 &rarr; humor_factor=1.4, &gt;65 &rarr; speech_speed=0.7x DEFAULT: 1.0</td>
    </tr>
    <tr>
      <td><strong>SYS-POL-004</strong></td>
      <td>POL-004 Data Anonymization</td>
      <td><strong>Data Anonymization:</strong> APPLY facial_blurring + voice_distortion BEFORE cloud_upload; PURGE raw_data in 24hrs</td>
    </tr>
  </tbody>
</table>`,

    // 4.2.3
    '4.2.3': `<p>The operational constraints placed on system design and deployment are detailed in the table below:</p>
<div class="table-caption">Table 4.2.3.1: System Operational Constraints</div>
<table>
  <thead>
    <tr>
      <th style="width: 22%;">Constraint</th>
      <th style="width: 58%;">System Requirement</th>
      <th style="width: 20%;">Impact Domain</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Real-time Response</strong></td>
      <td>Tour activation latency &le; 3min (95th percentile)</td>
      <td>Performance</td>
    </tr>
    <tr>
      <td><strong>Safety Compliance</strong></td>
      <td>Emergency stop activation within 0.5s of obstacle detection. Safety-critical issues (POL-001) escalated to human staff &le; 60sec</td>
      <td>Reliability / Safety</td>
    </tr>
    <tr>
      <td><strong>Data Throughput</strong></td>
      <td>Process 15+ concurrent audiovisual streams per robot</td>
      <td>Processing Capacity</td>
    </tr>
    <tr>
      <td><strong>Behavior Data Processing</strong></td>
      <td>ALL interaction logs cryptographically signed and archived for 90 days</td>
      <td>Security</td>
    </tr>
    <tr>
      <td><strong>Environmental Tolerance</strong></td>
      <td>Operate at -10&deg;C to 45&deg;C with &le;5% performance degradation</td>
      <td>Durability</td>
    </tr>
    <tr>
      <td><strong>Update Integrity</strong></td>
      <td>OTA updates with SHA-256 verification + automatic rollback on checksum failure</td>
      <td>Security / Maintainability</td>
    </tr>
  </tbody>
</table>`,

    // 4.2.4
    '4.2.4': `<p>The operational mode matrix governs the operational state transitions of the HTG humanoid robot:</p>
<div class="table-caption">Table 4.2.4.1: Operational Mode Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 18%;">Mode</th>
      <th style="width: 26%;">Trigger</th>
      <th style="width: 56%;">System Behavior</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Normal</strong></td>
      <td>Default operation</td>
      <td>Full functionality: navigation + interaction + analytics</td>
    </tr>
    <tr>
      <td><strong>Eco</strong></td>
      <td>Battery &lt;30%</td>
      <td>Disable non-essential features (projections/animations); reduce movement speed 50%</td>
    </tr>
    <tr>
      <td><strong>Maintenance</strong></td>
      <td>Technician override</td>
      <td>Expose diagnostic interfaces; suspend tourist interactions</td>
    </tr>
    <tr>
      <td><strong>Storm Safe</strong></td>
      <td>Precipitation &gt;5mm/h</td>
      <td>Navigate to charging dock; activate waterproof seals; disable outdoor sensor</td>
    </tr>
  </tbody>
</table>
<p>The state transitions between these operational modes are illustrated in the state transition diagram below:</p>
${getFig('4.2.4', 0)}`,

    // 4.2.5
    '4.2.5': `<p>The target quality attribute specifications prioritized for operational excellence are detailed below:</p>
<div class="table-caption">Table 4.2.5.1: Quality Attribute Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 20%;">Attribute</th>
      <th style="width: 32%;">Target</th>
      <th style="width: 32%;">Measurement Method</th>
      <th style="width: 16%;">Priority</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Performance</strong></td>
      <td>99% commands processed in &lt;1s</td>
      <td>Load testing with 100 concurrent users</td>
      <td><span style="color: #0284c7; font-weight: 700;">High</span></td>
    </tr>
    <tr>
      <td><strong>Reliability</strong></td>
      <td>99.5% uptime during operating hours</td>
      <td>System monitoring dashboard</td>
      <td><span style="color: #dc2626; font-weight: 700;">Critical</span></td>
    </tr>
    <tr>
      <td><strong>Security</strong></td>
      <td>Zero Personally Identifiable Information (PII) leaks</td>
      <td>Penetration testing + audit logs</td>
      <td><span style="color: #0284c7; font-weight: 700;">High</span></td>
    </tr>
    <tr>
      <td><strong>Maintainability</strong></td>
      <td>Hot-swap components in &lt;5min</td>
      <td>Mean Time To Repair (MTTR) tracking</td>
      <td><span style="color: #d97706; font-weight: 700;">Medium</span></td>
    </tr>
    <tr>
      <td><strong>Compatibility</strong></td>
      <td>Integrate with at least 3 Point of Sale (POS) systems</td>
      <td>API certification testing</td>
      <td><span style="color: #d97706; font-weight: 700;">Medium</span></td>
    </tr>
  </tbody>
</table>`,

    // 4.3
    '4.3': `<p>The following figure displays the use case diagram for the Humanoid Tourist Guide (HTG) system:</p>
${getFig('4.3', 0)}
<p>The detailed specifications for the 8 core system use cases are given in the tables below:</p>

<div class="table-caption">Table 4.3.1: Use Case Specification - UC_1: Initiate Tour</div>
<table>
  <tbody>
    <tr><th style="width: 25%;">Use Case Name</th><td style="width: 35%;">Initiate Tour</td><th style="width: 20%;">Use Case ID</th><td style="width: 20%;"><strong>UC_1</strong></td></tr>
    <tr><th>Priority</th><td>High</td><th>Related Requirements</th><td>BR_1, FR_1</td></tr>
    <tr><th>Actors</th><td colspan="3">Tourist (Primary)</td></tr>
    <tr><th>Description</th><td colspan="3">Enables tourists to start an autonomous guided tour via mobile app QR code scanning or on-robot touchscreen interaction.</td></tr>
    <tr><th>Trigger</th><td colspan="3">Tourist scans attraction QR code or approaches robot idle zone.</td></tr>
    <tr><th>Preconditions</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li>Robot in Idle or Standby state</li>
        <li>Battery level &ge; 40%</li>
        <li>Current location map calibrated</li>
        <li>Network connectivity confirmed</li>
      </ul>
    </td></tr>
    <tr><th>Basic Flow</th><td colspan="3">
      <ol style="margin: 0; padding-left: 18px;">
        <li>Tourist scans QR code via mobile phone or interacts with chest touchscreen</li>
        <li>System validates ticket / reservation credentials via API</li>
        <li>Queue management allocates optimal tour slot</li>
        <li>Robot navigates to tourist (&le;90s)</li>
        <li>Automatic language detection activates</li>
        <li>Personalized tour introduction begins</li>
      </ol>
    </td></tr>
    <tr><th>Alternative Flows</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li><strong>A1: Invalid Ticket:</strong> Display error on screen, guide visitor to ticketing counter.</li>
        <li><strong>A2: High Crowd Density:</strong> Suggest alternative starting POI or delay start by 5 minutes.</li>
        <li><strong>A3: Battery Low:</strong> Transfer reservation to adjacent standby robot automatically.</li>
      </ul>
    </td></tr>
    <tr><th>Postconditions</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li>Tour session initialized in fleet database</li>
        <li>Visitor profile linked to active guide robot</li>
        <li>Navigation path locked in local SLAM module</li>
      </ul>
    </td></tr>
    <tr><th>Non-functional Requirements</th><td colspan="3">Activation latency &le; 10s; Interface responsiveness &le; 200ms; Language auto-detection accuracy &ge; 95%.</td></tr>
  </tbody>
</table>

<div class="table-caption">Table 4.3.2: Use Case Specification - UC_2: Adapt Narration</div>
<table>
  <tbody>
    <tr><th style="width: 25%;">Use Case Name</th><td style="width: 35%;">Adapt Narration</td><th style="width: 20%;">Use Case ID</th><td style="width: 20%;"><strong>UC_2</strong></td></tr>
    <tr><th>Priority</th><td>High</td><th>Related Requirements</th><td>BR_1, FR_2</td></tr>
    <tr><th>Actors</th><td colspan="3">Tourist (Primary)</td></tr>
    <tr><th>Description</th><td colspan="3">Dynamically adjusts storytelling depth, humor level, and vocal pacing based on real-time visitor sentiment and engagement cues.</td></tr>
    <tr><th>Trigger</th><td colspan="3">Facial expression analysis detects disengagement or enthusiastic interest during narrative.</td></tr>
    <tr><th>Preconditions</th><td colspan="3">Active tour session; Perception camera array online; Audio pipeline functioning.</td></tr>
    <tr><th>Basic Flow</th><td colspan="3">
      <ol style="margin: 0; padding-left: 18px;">
        <li>Continuous emotion recognition assesses visitor valence and arousal (30 fps)</li>
        <li>Identify content fatigue or excitement patterns</li>
        <li>Retrieve alternative story variants from knowledge base</li>
        <li>Insert contextual question ("Want to hear a fun fact?")</li>
        <li>Adjust narration speed &plusmn;25%</li>
        <li>Resume adaptive guidance</li>
      </ol>
    </td></tr>
    <tr><th>Alternative Flows</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li><strong>B1: Child Detected:</strong> Switch to animated juvenile narrative with simplified vocabulary and physical gestures.</li>
        <li><strong>B2: Loud Ambient Noise:</strong> Increase speaker volume &le;85dB and display synchronous text subtitles on chest screen.</li>
      </ul>
    </td></tr>
    <tr><th>Postconditions</th><td colspan="3">Engagement delta logged; Adapted content tag recorded in session metrics.</td></tr>
    <tr><th>Non-functional Requirements</th><td colspan="3">Emotion classification latency &le; 300ms; Narration switch smoothness &le; 100ms jitter.</td></tr>
  </tbody>
</table>

<div class="table-caption">Table 4.3.3: Use Case Specification - UC_3: Handle Emergency</div>
<table>
  <tbody>
    <tr><th style="width: 25%;">Use Case Name</th><td style="width: 35%;">Handle Emergency</td><th style="width: 20%;">Use Case ID</th><td style="width: 20%;"><strong>UC_3</strong></td></tr>
    <tr><th>Priority</th><td>Critical</td><th>Related Requirements</th><td>BR_1, FR_3</td></tr>
    <tr><th>Actors</th><td colspan="3">Tourist, Security Staff, Robot Control Center Operator</td></tr>
    <tr><th>Description</th><td colspan="3">Executes fail-safe emergency response protocols upon obstacle collision threat, visitor medical distress, or severe weather warning.</td></tr>
    <tr><th>Trigger</th><td colspan="3">Proximity sensor &lt;0.5m, emergency stop button pressed, or severe storm broadcast received.</td></tr>
    <tr><th>Preconditions</th><td colspan="3">Robot actively operating in public zone.</td></tr>
    <tr><th>Basic Flow</th><td colspan="3">
      <ol style="margin: 0; padding-left: 18px;">
        <li>Immediate hardware motor disengage (&le;50ms)</li>
        <li>Activate 360&deg; alert strobe + 85dB alarm</li>
        <li>Transmit incident code and GPS coordinates to Control Center</li>
        <li>Staff reviews live feeds</li>
        <li>Execute remote override or reset</li>
      </ol>
    </td></tr>
    <tr><th>Alternative Flows</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li><strong>C1: Sensor Failure:</strong> Switch to stereo vision backup.</li>
        <li><strong>C2: Comms Loss:</strong> Autonomous return to safe charging base.</li>
        <li><strong>C3: Medical Emergency:</strong> Broadcast location to attraction first responders.</li>
      </ul>
    </td></tr>
    <tr><th>Postconditions</th><td colspan="3">Incident report with video evidence generated; System diagnostics report archived.</td></tr>
    <tr><th>Non-functional Requirements</th><td colspan="3">Reaction time &le; 0.5s; Alert visibility 50m range; ISO 13482 safety compliance certification.</td></tr>
  </tbody>
</table>

<div class="table-caption">Table 4.3.4: Use Case Specification - UC_4: Update Personality</div>
<table>
  <tbody>
    <tr><th style="width: 25%;">Use Case Name</th><td style="width: 35%;">Update Personality</td><th style="width: 20%;">Use Case ID</th><td style="width: 20%;"><strong>UC_4</strong></td></tr>
    <tr><th>Priority</th><td>Medium</td><th>Related Requirements</th><td>BR_2, FR_4.1, FR_4.2</td></tr>
    <tr><th>Actors</th><td colspan="3">Developer / Maintainer / Content Team</td></tr>
    <tr><th>Description</th><td colspan="3">Enables dynamic updates to robot personalities with new content packages (seasonal themes, cultural adaptations) through secure OTA deployment.</td></tr>
    <tr><th>Trigger</th><td colspan="3">Approved content package uploaded by designer.</td></tr>
    <tr><th>Preconditions</th><td colspan="3">Digital signature validated (SHA-256); Cultural compliance check passed; Maintenance window confirmed (&le;5% robots active).</td></tr>
    <tr><th>Basic Flow</th><td colspan="3">
      <ol style="margin: 0; padding-left: 18px;">
        <li>Designer uploads theme package via web portal</li>
        <li>System verifies package integrity and cultural filters</li>
        <li>Control Center schedules low-traffic deployment</li>
        <li>Push update via 5G network</li>
        <li>Robots apply update during narration gaps (&lt;500ms)</li>
        <li>Confirm version activation</li>
        <li>Monitor engagement delta</li>
      </ol>
    </td></tr>
    <tr><th>Alternative Flows</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li><strong>D1: Compliance Failure:</strong> Quarantine package + notify designer.</li>
        <li><strong>D2: Engagement Drop:</strong> Auto-rollback if satisfaction decreases &gt;15%.</li>
        <li><strong>D3: Tour Conflict:</strong> Pause update during active narration segments.</li>
      </ul>
    </td></tr>
    <tr><th>Postconditions</th><td colspan="3">Personality version registry updated; Content deployment log created.</td></tr>
    <tr><th>Non-functional Requirements</th><td colspan="3">Zero tour disruption; Update propagation &le; 90s for 50 robots; Content relevance &ge; 80%.</td></tr>
  </tbody>
</table>

<div class="table-caption">Table 4.3.5: Use Case Specification - UC_5: Generate Report</div>
<table>
  <tbody>
    <tr><th style="width: 25%;">Use Case Name</th><td style="width: 35%;">Generate Report</td><th style="width: 20%;">Use Case ID</th><td style="width: 20%;"><strong>UC_5</strong></td></tr>
    <tr><th>Priority</th><td>Medium</td><th>Related Requirements</th><td>BR_3, FR_5</td></tr>
    <tr><th>Actors</th><td colspan="3">Tourist Attraction Operator (Management)</td></tr>
    <tr><th>Description</th><td colspan="3">Automates daily operational and engagement reporting with actionable business insights.</td></tr>
    <tr><th>Trigger</th><td colspan="3">Scheduled daily at 03:00 or triggered on-demand by manager.</td></tr>
    <tr><th>Preconditions</th><td colspan="3">24h operational telemetry available; Valid operator credentials.</td></tr>
    <tr><th>Basic Flow</th><td colspan="3">
      <ol style="margin: 0; padding-left: 18px;">
        <li>Aggregate robot metrics (uptime, incidents, engagement)</li>
        <li>Calculate SLA compliance (uptime &ge; 98.5%)</li>
        <li>Identify maintenance priorities</li>
        <li>Generate PDF/HTML dashboard</li>
        <li>Distribute to stakeholder groups</li>
      </ol>
    </td></tr>
    <tr><th>Alternative Flows</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li><strong>E1: Data Anomaly:</strong> Flag inconsistencies + interpolate missing telemetry.</li>
        <li><strong>E2: Critical Alert:</strong> Trigger immediate SMS/email notifications to maintenance lead.</li>
      </ul>
    </td></tr>
    <tr><th>Postconditions</th><td colspan="3">Report archived with timestamp; Maintenance tickets created; SLA performance logged.</td></tr>
    <tr><th>Non-functional Requirements</th><td colspan="3">Generation time &le; 4min; Data accuracy 99.9%; RBAC access control enforced.</td></tr>
  </tbody>
</table>

<div class="table-caption">Table 4.3.6: Use Case Specification - UC_6: Monitor System</div>
<table>
  <tbody>
    <tr><th style="width: 25%;">Use Case Name</th><td style="width: 35%;">Monitor System</td><th style="width: 20%;">Use Case ID</th><td style="width: 20%;"><strong>UC_6</strong></td></tr>
    <tr><th>Priority</th><td>High</td><th>Related Requirements</th><td>BR_3, FR_6</td></tr>
    <tr><th>Actors</th><td colspan="3">Tourist Attraction Operator (Support Staff, Management)</td></tr>
    <tr><th>Description</th><td colspan="3">Provides real-time oversight of robot fleet status, physical safety telemetry, and attraction visitor crowd density.</td></tr>
    <tr><th>Trigger</th><td colspan="3">Continuous operation during attraction hours.</td></tr>
    <tr><th>Preconditions</th><td colspan="3">Telemetry system online; Alert thresholds configured; Dashboard initialized.</td></tr>
    <tr><th>Basic Flow</th><td colspan="3">
      <ol style="margin: 0; padding-left: 18px;">
        <li>Display real-time robot locations on interactive GIS map</li>
        <li>Visualize battery, thermal, and motor load status</li>
        <li>Detect visitor density hotspots via robot sensor fusion</li>
        <li>Flag performance deviations</li>
        <li>Update predictive maintenance schedule</li>
      </ol>
    </td></tr>
    <tr><th>Alternative Flows</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li><strong>F1: Threshold Breach:</strong> Auto-initiate safety protocols.</li>
        <li><strong>F2: Multiple Alerts:</strong> Prioritize using severity matrix.</li>
      </ul>
    </td></tr>
    <tr><th>Postconditions</th><td colspan="3">System health snapshot saved; Alert logs timestamped; Predictive maintenance tickets issued.</td></tr>
    <tr><th>Non-functional Requirements</th><td colspan="3">Refresh rate: 2Hz; System uptime: 99.95%; False positive rate &le; 2%.</td></tr>
  </tbody>
</table>

<div class="table-caption">Table 4.3.7: Use Case Specification - UC_7: System Maintenance & Updates</div>
<table>
  <tbody>
    <tr><th style="width: 25%;">Use Case Name</th><td style="width: 35%;">System Maintenance &amp; Updates</td><th style="width: 20%;">Use Case ID</th><td style="width: 20%;"><strong>UC_7</strong></td></tr>
    <tr><th>Priority</th><td>Medium</td><th>Related Requirements</th><td>BR_3, FR_7</td></tr>
    <tr><th>Actors</th><td colspan="3">Developer / Maintainer / Field Technician</td></tr>
    <tr><th>Description</th><td colspan="3">Manages seamless updates, hardware hot-swapping, and scheduled maintenance without tour disruption.</td></tr>
    <tr><th>Trigger</th><td colspan="3">Update package receipt or preventive maintenance schedule.</td></tr>
    <tr><th>Preconditions</th><td colspan="3">Secure connection established; Low-activity window confirmed; Validation tools available.</td></tr>
    <tr><th>Basic Flow</th><td colspan="3">
      <ol style="margin: 0; padding-left: 18px;">
        <li>Authenticate package (SHA-256)</li>
        <li>Backup current configuration</li>
        <li>Deploy during maintenance window</li>
        <li>Run post-update diagnostics</li>
        <li>Confirm version update</li>
      </ol>
    </td></tr>
    <tr><th>Alternative Flows</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li><strong>G1: Validation Fail:</strong> Quarantine package + alert dev team.</li>
        <li><strong>G2: Performance Drop:</strong> Auto-rollback to stable version.</li>
        <li><strong>G3: Hardware Swap:</strong> Hot-swap component in &le;5min.</li>
      </ul>
    </td></tr>
    <tr><th>Postconditions</th><td colspan="3">Version log updated; Performance baseline validated; Maintenance report filed.</td></tr>
    <tr><th>Non-functional Requirements</th><td colspan="3">Zero tour disruption; Cryptographic signing; Hot-swap time &le; 5min.</td></tr>
  </tbody>
</table>

<div class="table-caption">Table 4.3.8: Use Case Specification - UC_8: Safety Self-Checks</div>
<table>
  <tbody>
    <tr><th style="width: 25%;">Use Case Name</th><td style="width: 35%;">Safety Self-Checks</td><th style="width: 20%;">Use Case ID</th><td style="width: 20%;"><strong>UC_8</strong></td></tr>
    <tr><th>Priority</th><td>High</td><th>Related Requirements</th><td>BR_1, FR_8</td></tr>
    <tr><th>Actors</th><td colspan="3">Regulatory Authority (Primary), Safety Officer</td></tr>
    <tr><th>Description</th><td colspan="3">Ensures continuous regulatory adherence through automated safety self-checks and audit trail verification.</td></tr>
    <tr><th>Trigger</th><td colspan="3">Scheduled quarterly audit or safety incident inquiry.</td></tr>
    <tr><th>Preconditions</th><td colspan="3">Compliance database current; Audit trails accessible; Calibration certificates available.</td></tr>
    <tr><th>Basic Flow</th><td colspan="3">
      <ol style="margin: 0; padding-left: 18px;">
        <li>Execute automated self-check suite</li>
        <li>Compile evidence package</li>
        <li>Submit via regulatory portal</li>
        <li>Address minor findings</li>
        <li>Receive recertification</li>
      </ol>
    </td></tr>
    <tr><th>Alternative Flows</th><td colspan="3">
      <ul style="margin: 0; padding-left: 18px;">
        <li><strong>H1: Major Non-compliance:</strong> Initiate system lockdown.</li>
        <li><strong>H2: Spot Audit:</strong> Generate on-demand evidence bundle.</li>
      </ul>
    </td></tr>
    <tr><th>Postconditions</th><td colspan="3">Compliance status updated; Audit report archived; System adjustments logged.</td></tr>
    <tr><th>Non-functional Requirements</th><td colspan="3">Evidence generation &le; 15min; Data anonymization: 100% PII removal; Certification coverage: ISO 13482, GDPR, WCAG 2.1 AA.</td></tr>
  </tbody>
</table>`,

    // 4.4
    '4.4': `<p>This section defines the detailed life-cycle concepts for the Humanoid Tourist Guide system, including operational concepts, operational scenarios, acquisition, deployment, support, and retirement.</p>`,

    // 4.4.1
    '4.4.1': `<p>The HTG robot system delivers emotionally intelligent indoor and outdoor tourism experiences through autonomous navigation, adaptive storytelling, and real-time visitor engagement. Operating in public tourist attractions, it balances structured tours with flexible exploration while ensuring safety and cultural sensitivity.</p>
<div class="table-caption">Table 4.4.1.1: Core Operational Aspects</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Aspect</th>
      <th style="width: 75%;">Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Policies</strong></td>
      <td>GDPR-compliant data handling; ISO 13482 safety protocols; cultural sensitivity filters; WCAG 2.1 AA</td>
    </tr>
    <tr>
      <td><strong>Key Constraints</strong></td>
      <td>Operating range: 500m from base; battery life: 8hrs continuous; temperature: -10&deg;C to 45&deg;C</td>
    </tr>
    <tr>
      <td><strong>Modes of Operation</strong></td>
      <td>
        <ul style="margin: 0; padding-left: 18px;">
          <li><strong>Normal:</strong> Default operation (navigation + interaction + analytics)</li>
          <li><strong>Eco:</strong> Energy-saving mode (50% speed, disable projections)</li>
          <li><strong>Maintenance:</strong> Diagnostics &amp; technician override</li>
          <li><strong>Storm Safe:</strong> Weather protection &amp; auto-docking</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td><strong>User Roles</strong></td>
      <td>
        <ul style="margin: 0; padding-left: 18px;">
          <li><strong>Tourists:</strong> Primary users</li>
          <li><strong>Tourist Attraction Operator:</strong> Monitoring / override</li>
          <li><strong>Developer / Maintainer / Operator Team:</strong> Field maintenance</li>
          <li><strong>Content Designers:</strong> Content creation &amp; theme packaging</li>
          <li><strong>Regulatory Authority:</strong> Safety audits &amp; certification</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td><strong>Support Environment</strong></td>
      <td>
        <ul style="margin: 0; padding-left: 18px;">
          <li>24/7 cloud-based control center</li>
          <li>Network of automated charging docks</li>
          <li>AR-assisted remote diagnostics toolkit</li>
          <li>Multi-language helpdesk support</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>`,

    // 4.4.2
    '4.4.2': `<p>The critical operational scenarios demonstrate system behavior during peak cultural tours and unexpected component failures:</p>
<p><strong>SC-4: Cultural Heritage Tour</strong> (Related to BP-1.2 Personality Config, BP-2.2 Adaptive Storytelling):</p>
${getFig('4.4.2', 0)}
<p><strong>SC-5: Component Failure Recovery</strong> (Related to BP-2.3 Emergency Handling, BP-3.1 Data Aggregation):</p>
${getFig('4.4.2', 1)}`,

    // 4.4.3
    '4.4.3': `<p>The procurement and acquisition framework ensures rigorous supplier qualification, cost control, and intellectual property assurance:</p>
<div class="table-caption">Table 4.4.3.1: Procurement Framework</div>
<table>
  <thead>
    <tr>
      <th style="width: 22%;">Phase</th>
      <th style="width: 48%;">Activities</th>
      <th style="width: 30%;">Criteria</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Supplier Selection</strong></td>
      <td>RFQ to sensor/AI chip vendors; on-site capability audits</td>
      <td>
        <ul style="margin: 0; padding-left: 18px;">
          <li>5+ years robotics experience</li>
          <li>ISO 9001 certification</li>
          <li>Local service centers</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td><strong>Cost Management</strong></td>
      <td>
        <ul style="margin: 0; padding-left: 18px;">
          <li>Hardware: $2.1M (sensors 40%, compute 30%, chassis 30%)</li>
          <li>Software: $1.4M (licenses 20%, custom dev 80%)</li>
        </ul>
      </td>
      <td>ROI threshold: 3 years</td>
    </tr>
    <tr>
      <td><strong>Contracting</strong></td>
      <td>Milestone-based payments; 10% warranty holdback; IP sharing clauses</td>
      <td>Penalties for &gt;2-week delays</td>
    </tr>
    <tr>
      <td><strong>Risk Mitigation</strong></td>
      <td>Dual-sourcing critical components; escrow for proprietary firmware</td>
      <td>Minimum 30% local content requirement</td>
    </tr>
  </tbody>
</table>`,

    // 4.4.4
    '4.4.4': `<p>The phased deployment framework outlines site readiness, configuration, staff training, and live activation:</p>
<div class="table-caption">Table 4.4.4.1: Deployment Framework</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Deployment Stage</th>
      <th style="width: 45%;">Core Activities</th>
      <th style="width: 30%;">Exit Gate Criteria</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>1. Site Preparation</strong></td>
      <td>Infrastructure audit; 5G private network deployment; Wi-Fi 6E mesh survey; dock installation</td>
      <td>Coverage &ge; -65 dBm across 100% POIs</td>
    </tr>
    <tr>
      <td><strong>2. Robot Configuration</strong></td>
      <td>Personality localization; high-precision 3D SLAM map generation; safety exclusion zone setup</td>
      <td>Map accuracy &le; 2cm RMS error</td>
    </tr>
    <tr>
      <td><strong>3. Staff Training</strong></td>
      <td>Operator emergency response drills; maintenance technician certification; kiosk workflow review</td>
      <td>100% staff pass certification exam</td>
    </tr>
    <tr>
      <td><strong>4. Live Launch</strong></td>
      <td>Pilot group testing with 50 tourists; gradual fleet expansion; full operational handoff</td>
      <td>Customer satisfaction &ge; 85%</td>
    </tr>
  </tbody>
</table>
<p><strong>Integration Requirements:</strong></p>
<ol>
  <li><strong>Ticketing Systems:</strong> API integration with at least 3 POS platforms (e.g., Ticketmaster, local attraction gates).</li>
  <li><strong>Payment Gateways:</strong> Revenue-sharing settlement hooks and EMV-compliant contactless transaction support.</li>
  <li><strong>Weather Services:</strong> Real-time precipitation index feeds for automated storm-safe triggers.</li>
  <li><strong>Legacy POS:</strong> Backward-compatible QR code and barcode scanner interfaces.</li>
</ol>`,

    // 4.4.5
    '4.4.5': `<p>The tiered support and maintenance framework provides rapid incident response and preventive servicing:</p>
<div class="table-caption">Table 4.4.5.1: Maintenance Framework</div>
<table>
  <thead>
    <tr>
      <th style="width: 20%;">Support Tier</th>
      <th style="width: 20%;">Response Time</th>
      <th style="width: 35%;">Activities</th>
      <th style="width: 25%;">Tools</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>L1 (Helpdesk)</strong></td>
      <td>&lt;15min</td>
      <td>Remote diagnostics; visitor issue resolution</td>
      <td>Chatbot + knowledge base</td>
    </tr>
    <tr>
      <td><strong>L2 (Field Tech)</strong></td>
      <td>&lt;2hr</td>
      <td>Component replacement; sensor calibration</td>
      <td>AR goggles + mobile toolkit</td>
    </tr>
    <tr>
      <td><strong>L3 (R&amp;D)</strong></td>
      <td>&lt;24hr</td>
      <td>Firmware patches; navigation algorithm updates</td>
      <td>Simulation environment</td>
    </tr>
  </tbody>
</table>
<p>The update management and support lifecycle is depicted below:</p>
${getFig('4.4.5', 0)}`,

    // 4.4.6
    '4.4.6': `<p>The decommissioning and retirement protocol ensures legal compliance, privacy preservation, and environmentally responsible hardware disposal:</p>
<div class="table-caption">Table 4.4.6.1: Decommissioning Protocol</div>
<table>
  <thead>
    <tr>
      <th style="width: 22%;">Phase</th>
      <th style="width: 48%;">Activities</th>
      <th style="width: 30%;">Compliance Requirements</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Data Migration</strong></td>
      <td>
        <ul style="margin: 0; padding-left: 18px;">
          <li>Anonymized interaction data &rarr; AWS Glacier</li>
          <li>Personality profiles &rarr; encrypted archives</li>
          <li>Purge all PII within 72hrs</li>
        </ul>
      </td>
      <td>GDPR Article 17 "Right to Erasure"</td>
    </tr>
    <tr>
      <td><strong>Hardware Disposal</strong></td>
      <td>
        <ul style="margin: 0; padding-left: 18px;">
          <li>Sensor dismantling: Certified e-waste partners</li>
          <li>Battery recycling: Li-ion specialized facilities</li>
          <li>Chassis repurposing: Education donations</li>
        </ul>
      </td>
      <td>WEEE Directive 2012/19/EU</td>
    </tr>
    <tr>
      <td><strong>Software Deletion</strong></td>
      <td>
        <ul style="margin: 0; padding-left: 18px;">
          <li>Firmware cryptographic wiping</li>
          <li>Cloud instance termination</li>
          <li>License revocation</li>
        </ul>
      </td>
      <td>ISO/IEC 27040 data sanitization</td>
    </tr>
    <tr>
      <td><strong>Site Restoration</strong></td>
      <td>Remove charging infrastructure; landscape remediation</td>
      <td>Local environmental regulations</td>
    </tr>
  </tbody>
</table>`
  };

  console.log(`2. Updating ${Object.keys(section4Updates).length} Section 4 entries in Supabase...`);
  for (const [secId, content] of Object.entries(section4Updates)) {
    const { error } = await supabase
      .from('document_sections')
      .update({ content })
      .eq('project_id', PROJECT_ID)
      .eq('section_id', secId);

    if (error) {
      console.error(`Error updating Section ${secId}:`, error);
    } else {
      console.log(`Updated Section ${secId} successfully.`);
    }
  }

  console.log('Section 4 tables update complete!');
}

updateSection4().catch(console.error);
