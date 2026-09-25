const path = require('path');
const fs = require('fs');
const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

const updatedSections = {
  '3.5': {
    title: 'Major stakeholders',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 30%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Stakeholder</th>
      <th style="width: 70%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Influence/Relationship to Organization &amp; Business or System Development &amp; Operation</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Tourists</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Drive robot optimization via interactive feedback.</li>
          <li style="margin-bottom: 4px;">User adoption determines commercial scalability.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Tourists Attraction Operators</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Enable real-world deployment via site access/revenue-sharing.</li>
          <li style="margin-bottom: 4px;">Supply operational data for service upgrades.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">HTG Management</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Allocate R&amp;D resources to priority domains (navigation/affective computing).</li>
          <li style="margin-bottom: 4px;">Define business models.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Regulatory Authorities</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Impose safety/certification standards.</li>
          <li style="margin-bottom: 4px;">Compliance dictates deployment legality.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Technology Suppliers</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Provide critical components (sensors, chips).</li>
          <li style="margin-bottom: 4px;">Joint innovation to overcome technical bottlenecks.</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>`
  },
  '3.6.1': {
    title: 'Business environment',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 30%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Factor Category</th>
      <th style="width: 70%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Key Considerations</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">External Environment</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>Tourism Market Trends:</strong> Rising demand for interactive/contactless experiences post-pandemic</li>
          <li style="margin-bottom: 4px;"><strong>Regulatory Compliance:</strong> Adherence to outdoor robotics safety standards (e.g., ISO 13482, GDPR for visitor data)</li>
          <li style="margin-bottom: 4px;"><strong>Social Responsibility:</strong> Minimizing environmental footprint; preserving cultural heritage sites</li>
          <li style="margin-bottom: 4px;"><strong>Competitive Landscape:</strong> Theme parks deploying similar tech</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Internal Environment</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>Technical Capabilities:</strong> Dependence on AI/robotics R&amp;D expertise</li>
          <li style="margin-bottom: 4px;"><strong>Operational Risks:</strong> Unpredictable outdoor conditions (weather/terrain)</li>
          <li style="margin-bottom: 4px;"><strong>Organizational Culture:</strong> Agile innovation-driven development</li>
          <li style="margin-bottom: 4px;"><strong>Financial Constraints:</strong> High upfront R&amp;D investment vs. ROI timeline</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>`
  },
  '3.6.2': {
    title: 'Mission, goals and objective',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 25%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Element</th>
      <th style="width: 75%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Mission</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        Revolutionize indoor and outdoor tourism through emotionally intelligent robotic guides that make exploration accessible, engaging, and educational.
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Primary Goals</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ol style="margin: 0; padding-left: 20px;">
          <li style="margin-bottom: 4px;"><strong>Experience:</strong> Achieve 90% tourist satisfaction via personalized interactions.</li>
          <li style="margin-bottom: 4px;"><strong>Reliability:</strong> Ensure 99% operational uptime in diverse outdoor conditions.</li>
          <li style="margin-bottom: 4px;"><strong>Accessibility:</strong> Support 15+ languages to serve global attractions.</li>
        </ol>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">System Objectives</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Reduce attraction staffing costs by 40% through robot augmentation.</li>
          <li style="margin-bottom: 4px;">Increase average visitor dwell time by 25% via interactive engagement.</li>
          <li style="margin-bottom: 4px;">Capture real-time visitor sentiment data to optimize attraction layouts.</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>`
  },
  '3.6.3': {
    title: 'Business model',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 30%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Component</th>
      <th style="width: 70%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Strategy</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Value Proposition</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        "Fun-driven exploration" via robots combining navigation, storytelling, and emotional responsiveness.
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Revenue Streams</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>Robot-as-a-Service (RaaS):</strong> Subscription fees from attraction operators.</li>
          <li style="margin-bottom: 4px;"><strong>Data Analytics:</strong> Premium insights on visitor behavior.</li>
          <li style="margin-bottom: 4px;"><strong>Ad Partnerships:</strong> Contextual promotions during tours.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Distribution/Deployment Channels</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Direct sales to major theme parks/UNESCO sites.</li>
          <li style="margin-bottom: 4px;">Partnerships with tourism boards for regional rollout.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Business/Strategic Alliances</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>Technology:</strong> Sensor/AI framework providers (e.g., NVIDIA, Bosch).</li>
          <li style="margin-bottom: 4px;"><strong>Industry:</strong> Tourism consortiums (e.g., the World Travel &amp; Tourism Council (WTTC)) for co-marketing.</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Cost Structure</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>55%</strong> R&amp;D (navigation/affective computing)</li>
          <li style="margin-bottom: 4px;"><strong>30%</strong> Hardware production</li>
          <li style="margin-bottom: 4px;"><strong>15%</strong> Field maintenance/updates</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>`
  },
  '3.6.4': {
    title: 'Information environment',
    section_type: 'BusinessRS',
    content: `<p style="margin-bottom: 12px; line-height: 1.6;">This section is supposed to describe the overall strategy for organization-wide decisions on common frameworks for multiple information systems. Since this project does not involve multiple information systems, there is no such common framework. However, the project portfolio, long-term system plan and database configuration are as below:</p>
<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 25%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Element</th>
      <th style="width: 75%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Strategy &amp; Constraints</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Project Portfolio</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>Priority Sequencing:</strong> 1) Core navigation system &rarr; 2) Personality engine &rarr; 3) Multi-language support</li>
          <li style="margin-bottom: 4px;"><strong>Interdependencies:</strong> Shared AI training data pipelines constrain parallel development</li>
          <li style="margin-bottom: 4px;"><strong>Resource Constraints:</strong> 70% engineering capacity allocated to vision/navigation R&amp;D</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Long-Term System Plan</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>Edge-Cloud Hybrid Architecture:</strong> On-robot processing for real-time decisions + cloud analytics for behavior optimization</li>
          <li style="margin-bottom: 4px;"><strong>Legacy Constraints:</strong> Must integrate with attraction operators' existing ticketing/POS APIs</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Database Configuration</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>Centralized Tourist Interaction DB:</strong> Stores anonymized behavioral/sentiment data (AWS S3)</li>
          <li style="margin-bottom: 4px;"><strong>Access Control:</strong> Tourist Attraction operators access only their site's dataset; HTG robot company retains global analytics rights</li>
          <li style="margin-bottom: 4px;"><strong>Compliance:</strong> Data residency rules require regional replication (EU/US/APAC clusters)</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>`
  },
  '3.7.1': {
    title: 'Business processes',
    section_type: 'BusinessRS',
    content: `<p style="margin-bottom: 6px;"><strong>Figure 3.7.1.1:</strong> BP-1: Robot Deployment Cycle</p>
<p style="margin-bottom: 6px;"><strong>Figure 3.7.1.2:</strong> BP-2: Daily Visitor Engagement</p>
<p style="margin-bottom: 12px;"><strong>Figure 3.7.1.3:</strong> BP-3: Operational Analytics</p>
<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 9.5pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 10%; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-weight: 700; color: #0f172a;">Process ID</th>
      <th style="width: 18%; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-weight: 700; color: #0f172a;">Process Name</th>
      <th style="width: 32%; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-weight: 700; color: #0f172a;">Procedure Steps</th>
      <th style="width: 20%; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-weight: 700; color: #0f172a;">System Interfaces &amp; Dependencies</th>
      <th style="width: 20%; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-weight: 700; color: #0f172a;">Outputs / Deliverables</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-1.1</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">Site Assessment</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Conduct terrain scan using LiDAR/RTK-GPS<br>2. Map POIs and safety exclusion zones<br>3. Validate 5G/Wi-Fi coverage hotspots<br>4. Generate digital twin simulation<br>5. Approve deployment blueprint</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">GIS Mapping Module; Network Analyzer API; 3D Simulation Toolkit</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Site Deployment Report; Risk Mitigation Plan</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-1.2</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">Personality Configuration (Related to SC-4)</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Select base personality template (e.g., "Historian"/"Adventurer")<br>2. Load attraction-specific knowledge base<br>3. Calibrate humor/sensitivity thresholds<br>4. Integrate local cultural narratives<br>5. Validate through A/B testing</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Personality Engine API; Content Management System; A/B Testing Framework</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Personality Profile; Cultural Compliance Certificate</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-1.3</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">Field Testing</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Deploy HTG<br>2. Execute stress tests (crowd/terrain/weather)<br>3. Record navigation failure rates<br>4. Collect tourist beta feedback<br>5. Generate optimization report</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Robot Diagnostics Console; Feedback Aggregator; Performance Monitor</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Test Validation Report; Optimization Roadmap</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-2.1</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">On-Demand Tour Activation</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Tourist scans attraction QR code<br>2. System assigns robot based on queue logic<br>3. Robot navigates to meeting point<br>4. Initiate welcome ritual (language detection)<br>5. Activate tour tracking</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Mobile App Gateway; Queue Management System; Navigation Controller</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Tour Session ID; Visitor Digital Badge</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-2.2</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">Adaptive Storytelling (Related to SC-4)</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Monitor visitor engagement via gaze/voice analysis<br>2. Adjust content depth based on age/culture<br>3. Trigger interactive Q&amp;A during low engagement<br>4. Insert location-based surprises<br>5. Record emotional response metrics</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Affective Computing Subsystem; Real-time Analytics Engine; Content Scheduler</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Engagement Score; Personalized Narrative Log</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-2.3</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">Emergency Handling (Related to SC-5)</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Detect anomalies via sensors/AI (POL-001)<br>2. Classify incident severity (1-5)<br>3. Execute contingency protocol<br>4. Notify control center/staff<br>5. Log incident resolution</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Safety Monitoring System; Alert Dispatcher; Incident Database</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Incident Report; Recovery Time Metric</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-3.1</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">Behavior Data Aggregation (Related to SC-5)</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Collect raw sensor/audio/video streams<br>2. Anonymize PII within 1hr (POL-004)<br>3. Compress &amp; encrypt data<br>4. Batch upload to cloud storage<br>5. Update data catalog</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Data Anonymizer; AWS S3 Connector; Metadata Catalog</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Anonymized Dataset; Data Integrity Report</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-3.2</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">Sentiment Analysis</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Extract voice tonality &amp; facial expressions<br>2. Calculate enjoyment/frustration index<br>3. Correlate with location/duration<br>4. Flag critical feedback<br>5. Generate attraction heatmap</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Emotion Recognition AI; Spark Analytics; Cluster Dashboard Renderer</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Sentiment Index; Attraction Hotspot Map</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 700; vertical-align: top;">BP-3.3</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600; vertical-align: top;">Performance Reporting</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">1. Aggregate operational KPIs<br>2. Compare against SLA targets<br>3. Identify maintenance trends<br>4. Generate executive summary<br>5. Distribute to stakeholders</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">BI Reporting Tool; SLA Compliance Checker; Email Automation</td>
      <td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Monthly Performance Pack; ROI Analysis</td>
    </tr>
  </tbody>
</table>`
  },
  '3.7.2': {
    title: 'Business operational policies and rules',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 18%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Policy/Rule ID</th>
      <th style="width: 26%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Name</th>
      <th style="width: 38%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Logic</th>
      <th style="width: 18%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Linked Process</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 700; vertical-align: top;">POL-001</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Safety Distance Protocol</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">IF robot detects human &lt; 0.5m &rarr; STOP movement + play alert + notify control center</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">BP-2.1, BP-2.3</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 700; vertical-align: top;">POL-002</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Queue Optimization</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">IF wait time &gt; 15min &rarr; activate standby robots OR offer digital coupons</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">BP-2.1</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 700; vertical-align: top;">POL-003</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Content Adaptation</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">IF visitor age &lt; 12 &rarr; increase humor/fun facts by 40%; IF age &gt; 65 &rarr; reduce speed by 30%</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">BP-2.2</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 700; vertical-align: top;">POL-004</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Data Anonymization</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">ALL visitor facial data &rarr; deleted within 24hrs; behavior metrics &rarr; aggregated within 1hr</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">BP-3.1</td>
    </tr>
  </tbody>
</table>`
  },
  '3.7.3': {
    title: 'Business operational constraints',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 30%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Constraint</th>
      <th style="width: 25%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Type</th>
      <th style="width: 45%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Requirement</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Tour Activation Response</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Performance</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Robot dispatch &le; 3min after QR scan</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Incident Resolution</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Performance</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Safety-critical issues (POL-001) escalated to human staff &le; 60sec</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Behavior Data Processing</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Management</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">ALL interaction logs cryptographically signed and archived for 90 days</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Personality Updates</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Management</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Cultural content revalidated quarterly by local historians</td>
    </tr>
  </tbody>
</table>`
  },
  '3.7.4': {
    title: 'Business operational modes and states',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 25%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Mode</th>
      <th style="width: 35%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Trigger Condition</th>
      <th style="width: 40%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Operational Protocol</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Peak Load Mode</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">&gt;80% of the total number of HTG have been occupied.</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li>Redirect visitors to AR app alternative</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Storm Safety Mode</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Weather API detects precipitation &gt;5mm/h</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li>Auto-return to charging stations</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Manual Override</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">System failure OR POL-001 violation</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li>Remote control by operator center</li>
          <li>Fallback to human docents with robot data sync</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>`
  },
  '3.7.5': {
    title: 'Business operational quality',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 35%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Metric</th>
      <th style="width: 30%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Target</th>
      <th style="width: 35%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Measurement Method</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Tour Completion Rate</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">&ge;95% of activated sessions</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">System logs of start/end waypoints</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Visitor Satisfaction - Net Promoter Score (NPS)</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">&ge;60</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Post-tour mobile survey</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">System Availability</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">98.5% during attraction hours</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Uptime monitoring dashboard</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top;">Incident Recovery Time</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">&le;15min for non-critical failures</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">Maintenance ticket resolution logs</td>
    </tr>
  </tbody>
</table>`
  },
  '3.8.1': {
    title: 'Preliminary operational concept',
    section_type: 'BusinessRS',
    content: `<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 25%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Aspect</th>
      <th style="width: 75%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Core Functions</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ol style="margin: 0; padding-left: 20px;">
          <li style="margin-bottom: 4px;">Autonomous outdoor navigation with obstacle avoidance</li>
          <li style="margin-bottom: 4px;">Emotion-aware visitor interaction</li>
          <li style="margin-bottom: 4px;">Real-time multilingual storytelling</li>
          <li style="margin-bottom: 4px;">Emergency incident response</li>
        </ol>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Operational Policies</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">GDPR/CCPA-compliant data handling</li>
          <li style="margin-bottom: 4px;">ISO 13482 safety certification</li>
          <li style="margin-bottom: 4px;">Cultural sensitivity protocols for content</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Key Constraints</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Maximum 8hr continuous operation per charge</li>
          <li style="margin-bottom: 4px;">Operational temperature: -10&deg;C to 45&deg;C</li>
          <li style="margin-bottom: 4px;">Terrain slope &le; 15&deg;</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Modes of Operation</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;"><strong>Normal:</strong> Full interactive tours</li>
          <li style="margin-bottom: 4px;"><strong>Economic:</strong> Reduced mobility for battery conservation</li>
          <li style="margin-bottom: 4px;"><strong>Maintenance:</strong> Diagnostics/update mode</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">User Classes</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ol style="margin: 0; padding-left: 20px;">
          <li style="margin-bottom: 4px;"><strong>Tourists:</strong> Primary users</li>
          <li style="margin-bottom: 4px;"><strong>Tourists Attraction Operator Staff:</strong> Monitoring/override</li>
          <li style="margin-bottom: 4px;"><strong>HTG Technicians:</strong> Maintenance</li>
        </ol>
      </td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Support Environment</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Remote Over-the-Air (OTA) update system</li>
          <li style="margin-bottom: 4px;">24/7 control center with AR-assisted troubleshooting</li>
          <li style="margin-bottom: 4px;">On-site charging stations with environmental hardening</li>
        </ul>
      </td>
    </tr>
  </tbody>
</table>`
  },
  '3.9': {
    title: 'Project constraints',
    section_type: 'BusinessRS',
    content: `<p style="margin-bottom: 12px; font-weight: 500;">Project constraints:</p>
<table style="width: 100%; border-collapse: collapse; margin: 12px 0 16px 0; font-size: 10pt;" border="1">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="width: 22%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Constraint Category</th>
      <th style="width: 38%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Specific Factors</th>
      <th style="width: 20%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Budget Impact</th>
      <th style="width: 20%; border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 700; color: #0f172a;">Timeline Impact</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Hardware Development</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Custom sensor fusion module R&amp;D</li>
          <li style="margin-bottom: 4px;">IP68 waterproofing certification</li>
          <li style="margin-bottom: 4px;">Battery energy density optimization</li>
        </ul>
      </td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">+$1.2M vs. baseline</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">+8 months for iterative prototyping</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Regulatory Compliance</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">ISO 13482 safety certification</li>
          <li style="margin-bottom: 4px;">GDPR/CCPA data privacy audits</li>
          <li style="margin-bottom: 4px;">Local tourism authority approvals</li>
        </ul>
      </td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">$350K in testing/certification fees</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">+6 months for compliance validation</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Supply Chain</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Global chip shortage affecting NVIDIA Jetson supply</li>
          <li style="margin-bottom: 4px;">Specialty LiDAR sensor lead times (18+ weeks)</li>
        </ul>
      </td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">15% cost escalation for critical components</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">+5 months procurement delays</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Technical Complexity</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">All-weather terrain adaptation algorithms</li>
          <li style="margin-bottom: 4px;">Real-time emotion recognition accuracy</li>
        </ul>
      </td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">+$780K for AI training compute</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">+9 months for R&amp;D iteration</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Field Validation</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Cross-season testing (snow/monsoon)</li>
          <li style="margin-bottom: 4px;">High-traffic site access coordination</li>
          <li style="margin-bottom: 4px;">Cultural adaptation trials</li>
        </ul>
      </td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">$420K in site leasing/staffing</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">+4 months for seasonal cycles</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 600; vertical-align: top; background-color: #f8fafc;">Talent Acquisition</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">
        <ul style="margin: 0; padding-left: 20px; list-style-type: disc;">
          <li style="margin-bottom: 4px;">Shortage of robotics engineers with HRI expertise</li>
          <li style="margin-bottom: 4px;">Bidding wars for affective computing specialists</li>
        </ul>
      </td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">25% premium on specialized hires</td>
      <td style="border: 1px solid #cbd5e1; padding: 8px 12px; vertical-align: top;">+3 months recruitment lag</td>
    </tr>
  </tbody>
</table>`
  }
};

async function run() {
  console.log('Signing in...');
  await signInUser();

  // Update Supabase
  for (const [secId, secData] of Object.entries(updatedSections)) {
    console.log(`Updating section ${secId} in Supabase...`);
    const { error: updErr } = await supabase
      .from('document_sections')
      .update({
        title: secData.title,
        content: secData.content
      })
      .eq('project_id', PROJECT_ID)
      .eq('section_id', secId);

    if (updErr) {
      console.error(`Error updating ${secId}:`, updErr);
    } else {
      console.log(`Successfully updated ${secId} (${secData.title})`);
    }
  }

  // Update local htg_sections_content.json
  const htgPath = path.resolve(__dirname, 'htg_sections_content.json');
  if (fs.existsSync(htgPath)) {
    const rawJson = JSON.parse(fs.readFileSync(htgPath, 'utf8'));
    for (const [secId, secData] of Object.entries(updatedSections)) {
      if (rawJson[secId]) {
        rawJson[secId].title = secData.title;
        rawJson[secId].html_content = secData.content;
      }
    }
    fs.writeFileSync(htgPath, JSON.stringify(rawJson, null, 2), 'utf8');
    console.log('Updated htg_sections_content.json successfully!');
  }

  console.log('All updates complete!');
}

run();
