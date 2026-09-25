const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

async function updateSection6() {
  console.log('1. Signing in to Supabase...');
  await signInUser();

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
    if (figureMap[secId] && figureMap[secId][idx]) return figureMap[secId][idx];
    return '';
  };

  const section6Updates = {
    // 6.1
    '6.1': `<p>This Software Requirements Specification (SoftwareRS) details the functional, behavioral, and performance requirements for the software subsystems of the Humanoid Tourist Guide (HTG) platform. This includes both onboard robot software (HTG-OS) and the cloud-based Robot Control Center (HTG-RCC).</p>`,

    // 6.2
    '6.2': `<p>The purpose of the software product is to coordinate autonomous fleet navigation, execute emotionally expressive multimodal dialogues with museum and park visitors, enforce ISO 13482 safety interlocks, and provide central operators with real-time teleoperation, health telemetry, and business intelligence reporting.</p>`,

    // 6.3
    '6.3': `<p>The software scope encompasses the real-time ROS 2 onboard stack, edge AI inference pipelines, cloud microservices architecture on AWS, web management consoles, mobile visitor applications, and external REST/MQTT API gateways connecting to ticketing and facility systems.</p>`,

    // 6.4
    '6.4': `<p>The software product perspective is illustrated in the architectural diagrams below, highlighting the cloud-to-edge communication topology and component interactions:</p>
<p>The HTG RCC System Web Application Architecture on AWS is illustrated below:</p>
${getFig('6.4', 0)}
<p>The HTG RCC System Product Perspective and Server-Robot Topology is depicted below:</p>
${getFig('6.4', 1)}
<div class="table-caption">Table 6.4.0.1: High-Level Software Interface Summary</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Interface Category</th>
      <th style="width: 75%;">Specification / Standard</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>User Interfaces</strong></td><td>Web-based console (Chrome / Firefox / Safari latest 2 versions)</td></tr>
    <tr><td><strong>Hardware Interfaces</strong></td><td>Minimum 1 Gbps Ethernet or 5G cellular backhaul</td></tr>
    <tr><td><strong>Software Interfaces</strong></td><td>Python 3.10+, ROS 2 Humble, PostgreSQL 14+, Keycloak 22.0+</td></tr>
    <tr><td><strong>Communications</strong></td><td>TLS 1.3 encryption for all external traffic; MQTT 5.0; gRPC</td></tr>
    <tr><td><strong>Memory</strong></td><td>16 GB RAM minimum per server node; 64 GB recommended in cluster</td></tr>
    <tr><td><strong>Operations</strong></td><td>24/7 availability with &le;15min quarterly maintenance windows</td></tr>
    <tr><td><strong>Service Interfaces</strong></td><td>OAuth 2.0 authentication for third-party integrations</td></tr>
  </tbody>
</table>`,

    // 6.4.1
    '6.4.1': `<p>The system interfaces connecting the HTG Robot Control Center (RCC) server with peripheral management nodes are detailed below:</p>
<div class="table-caption">Table 6.4.1.1: RCC System Interfaces</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Interface</th>
      <th style="width: 25%;">Functionality</th>
      <th style="width: 50%;">Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Robot Command Interface</strong></td>
      <td>Fleet Control</td>
      <td>Issues high-level mission goals, path waypoints, and emergency stop triggers to active robots.</td>
    </tr>
    <tr>
      <td><strong>Telemetry Ingestion Gateway</strong></td>
      <td>Status Monitoring</td>
      <td>Ingests 50 Hz positional odometry, battery metrics, thermal states, and network latency reports.</td>
    </tr>
    <tr>
      <td><strong>Content Distribution Gateway</strong></td>
      <td>OTA Deployment</td>
      <td>Distributes signed narrative packages, multi-lingual audio files, and exhibition maps.</td>
    </tr>
    <tr>
      <td><strong>Ticketing System Connector</strong></td>
      <td>Schedule Sync</td>
      <td>Synchronizes booked tour group reservations and VIP visitor preference tags.</td>
    </tr>
  </tbody>
</table>`,

    // 6.4.2
    '6.4.2': `<p>The web-based user interfaces provide operators, maintenance personnel, and facility managers with role-specific views:</p>
<div class="table-caption">Table 6.4.2.1: User Interface Layout Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Interface View</th>
      <th style="width: 20%;">Display Type</th>
      <th style="width: 50%;">Layout &amp; Interaction Characteristics</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Monitoring Dashboard</strong></td>
      <td>Desktop Web View</td>
      <td>Responsive grid layout (&ge;1280x720), real-time robot avatars on GIS floorplan map, color-coded status badges.</td>
    </tr>
    <tr>
      <td><strong>Alert Notification Console</strong></td>
      <td>Toast Overlay</td>
      <td>Prioritized pop-up notifications (Critical, Warning, Info) with distinctive audio cues per severity level.</td>
    </tr>
    <tr>
      <td><strong>Analytics Reporting Portal</strong></td>
      <td>Interactive Charts</td>
      <td>Uptime heatmaps, visitor satisfaction curves, battery health trends, with one-click CSV and PDF export.</td>
    </tr>
    <tr>
      <td><strong>Robot Touchscreen UI</strong></td>
      <td>10.1" Mobile Touch</td>
      <td>High-contrast sunlight readable interface with 10-point capacitive multi-touch and multilingual subtitles.</td>
    </tr>
  </tbody>
</table>`,

    // 6.4.3
    '6.4.3': `<p>The hardware interface requirements governing edge computing, sensors, and network interconnects are specified below:</p>
<div class="table-caption">Table 6.4.3.1: Hardware Interface Requirements</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Hardware Bus / Port</th>
      <th style="width: 35%;">Electrical &amp; Physical Standard</th>
      <th style="width: 40%;">Supported Hardware Subsystems</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>PCIe Gen 4 x4</strong></td>
      <td>High-speed onboard expansion bus</td>
      <td>NVIDIA Orin SoC &harr; Hailo-8 NPU accelerator modules</td>
    </tr>
    <tr>
      <td><strong>Gigabit Ethernet (1000BASE-T)</strong></td>
      <td>M12 X-coded industrial connectors</td>
      <td>Ouster OS2-128 LiDAR &amp; Intel RealSense depth cameras</td>
    </tr>
    <tr>
      <td><strong>CAN 2.0B / CAN-FD</strong></td>
      <td>ISO 11898-2 differential pair (1 Mbps)</td>
      <td>Maxon BLDC motor controllers &amp; battery BMS telemetry</td>
    </tr>
    <tr>
      <td><strong>USB 3.2 Gen 2</strong></td>
      <td>Type-C with locking thumbscrews</td>
      <td>Knowles 8-channel microphone array &amp; diagnostic ports</td>
    </tr>
  </tbody>
</table>`,

    // 6.4.4
    '6.4.4': `<p>The software middleware components and protocol interfaces are summarized in the table below:</p>
<div class="table-caption">Table 6.4.4.1: Software Middleware Stack &amp; Protocols</div>
<table>
  <thead>
    <tr>
      <th style="width: 20%;">Software Component</th>
      <th style="width: 15%;">Specification</th>
      <th style="width: 30%;">Purpose</th>
      <th style="width: 35%;">Interface Protocol</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Robot OS (HTG-OS)</strong></td>
      <td>v3.1+</td>
      <td>Real-time motor &amp; navigation control</td>
      <td>ROS 2 DDS (RTPS over UDP)</td>
    </tr>
    <tr>
      <td><strong>PostgreSQL Database</strong></td>
      <td>v14.8+</td>
      <td>Operational data &amp; telemetry store</td>
      <td>SQL via psycopg3 (TCP/5432)</td>
    </tr>
    <tr>
      <td><strong>Authentication Service</strong></td>
      <td>Keycloak 22.0+</td>
      <td>Identity &amp; access management (RBAC)</td>
      <td>OIDC / OAuth 2.0 (HTTPS/443)</td>
    </tr>
    <tr>
      <td><strong>Map Server (OpenLayers)</strong></td>
      <td>v7.4+</td>
      <td>Geospatial facility visualization</td>
      <td>WMTS / WFS (HTTPS/443)</td>
    </tr>
    <tr>
      <td><strong>Analytics Engine (Elastic)</strong></td>
      <td>v8.11+</td>
      <td>Distributed log indexing &amp; search</td>
      <td>Elasticsearch REST API (TCP/9200)</td>
    </tr>
    <tr>
      <td><strong>MQTT Broker (EMQX)</strong></td>
      <td>v5.1+</td>
      <td>High-throughput telemetry broker</td>
      <td>MQTT 5.0 over TLS 1.3 (TCP/8883)</td>
    </tr>
  </tbody>
</table>`,

    // 6.4.5
    '6.4.5': `<p>The external and inter-server communication interfaces are detailed in the table below:</p>
<div class="table-caption">Table 6.4.5.1: Network Communications Protocols</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Communication Channel</th>
      <th style="width: 40%;">Protocol &amp; Encryption Standard</th>
      <th style="width: 35%;">Quality of Service (QoS)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Robot &harr; HTG-RCC</strong></td>
      <td>MQTT 5.0 over TLS 1.3 (TCP/8883)</td>
      <td>QoS Level 1 (commands), QoS Level 2 (telemetry)</td>
    </tr>
    <tr>
      <td><strong>Inter-Server Cluster</strong></td>
      <td>gRPC over HTTP/2 (TCP/50051) with Protobuf</td>
      <td>Latency &le; 10 ms across cluster nodes</td>
    </tr>
    <tr>
      <td><strong>Public Web API</strong></td>
      <td>RESTful JSON API over HTTPS (TCP/443)</td>
      <td>OpenAPI 3.1 specification; 99.9% uptime</td>
    </tr>
    <tr>
      <td><strong>Emergency Telemetry Channel</strong></td>
      <td>Dedicated LoRaWAN (915 MHz fallback, 10 km range)</td>
      <td>Priority Level 1 (always preempts)</td>
    </tr>
    <tr>
      <td><strong>Admin Console Streaming</strong></td>
      <td>Secure WebSockets (WSS/443)</td>
      <td>Live bi-directional telemetry streaming (60 Hz)</td>
    </tr>
  </tbody>
</table>`,

    // 6.4.6
    '6.4.6': `<p>The memory allocation limits for server nodes and onboard edge compute are detailed below:</p>
<div class="table-caption">Table 6.4.6.1: Memory Allocation Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">System Node</th>
      <th style="width: 20%;">Minimum RAM</th>
      <th style="width: 25%;">Recommended RAM</th>
      <th style="width: 30%;">Notes / Storage Allocation</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>RCC Cloud Server</strong></td>
      <td>16 GB RAM</td>
      <td>64 GB RAM</td>
      <td>Per Kubernetes worker node; 500 GB NVMe cache</td>
    </tr>
    <tr>
      <td><strong>Onboard Robot Compute</strong></td>
      <td>32 GB LPDDR5</td>
      <td>64 GB LPDDR5</td>
      <td>Shared CPU/GPU memory on Jetson Orin; 256 GB SSD</td>
    </tr>
    <tr>
      <td><strong>Time-Series Database</strong></td>
      <td>8 GB RAM</td>
      <td>32 GB RAM</td>
      <td>Dedicated InfluxDB buffer with 30-day retention</td>
    </tr>
    <tr>
      <td><strong>Edge AI Perception Buffer</strong></td>
      <td>4 GB RAM</td>
      <td>8 GB RAM</td>
      <td>Allocated exclusively for camera frame ring buffers</td>
    </tr>
  </tbody>
</table>`,

    // 6.4.7
    '6.4.7': `<p>The operational schedules, data processing lifecycle, and backup routines are structured as follows:</p>
<div class="table-caption">Table 6.4.7.1: Software Operations Schedule &amp; Data Purging</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Operational Phase</th>
      <th style="width: 25%;">Time Window</th>
      <th style="width: 50%;">Governed Activities &amp; Automated Procedures</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Interactive Operations</strong></td>
      <td>08:00 &ndash; 22:00</td>
      <td>Live operator-monitored guided tours; active telemetry ingestion (&le;500ms latency).</td>
    </tr>
    <tr>
      <td><strong>Unattended Operations</strong></td>
      <td>22:00 &ndash; 06:00</td>
      <td>Autonomous docking; deep battery charging; batch AI model optimization; diagnostic audits.</td>
    </tr>
    <tr>
      <td><strong>Automated Data Purging</strong></td>
      <td>Nightly at 03:30</td>
      <td>Purge volatile raw video (24h limit); roll 30-day telemetry; archive 90-day logs to S3 Glacier.</td>
    </tr>
    <tr>
      <td><strong>Backup &amp; Recovery</strong></td>
      <td>Continuous</td>
      <td>Incremental database backups every 2 hours; recovery time objective (RTO) &le; 15 minutes.</td>
    </tr>
  </tbody>
</table>`,

    // 6.4.8
    '6.4.8': `<p>The site adaptation requirements for configuring the software to new cultural institutions and museum facilities are detailed below:</p>
<div class="table-caption">Table 6.4.8.1: Site Adaptation Configurations</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Configuration Area</th>
      <th style="width: 70%;">Adaptation Specification</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Geospatial Floorplans</strong></td><td>Import CAD DXF / GeoJSON floorplans into RCC GIS map server with &plusmn;5cm geo-referencing.</td></tr>
    <tr><td><strong>Point of Interest (POI) Tags</strong></td><td>Configure interactive multimedia trigger zones with customizable exhibition narratives.</td></tr>
    <tr><td><strong>Safety Exclusion Zones</strong></td><td>Define restricted corridors, staircases, and sensitive art display zones with automated no-go barriers.</td></tr>
  </tbody>
</table>`,

    // 6.4.9
    '6.4.9': `<p>The third-party service integration interfaces are summarized below:</p>
<div class="table-caption">Table 6.4.9.1: Third-Party Service Interfaces</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Service Type</th>
      <th style="width: 35%;">Integration Purpose</th>
      <th style="width: 40%;">Interface Protocol &amp; Security</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Cloud Storage</strong></td>
      <td>Compliant log archival and evidence storage</td>
      <td>AWS S3 API (Server-side AES-256 encryption)</td>
    </tr>
    <tr>
      <td><strong>Federated Identity</strong></td>
      <td>Single Sign-On (SSO) for staff &amp; administrators</td>
      <td>OpenID Connect / SAML 2.0 via Keycloak</td>
    </tr>
    <tr>
      <td><strong>Translation AI Engine</strong></td>
      <td>Real-time 15-language translation</td>
      <td>gRPC over TLS with Google Cloud Translation API</td>
    </tr>
    <tr>
      <td><strong>Weather Intelligence</strong></td>
      <td>Automated precipitation alerts</td>
      <td>OpenWeatherMap REST API / LoRaWAN feed</td>
    </tr>
  </tbody>
</table>`,

    // 6.5
    '6.5': `<p>The core software capabilities are grouped into seven primary functional modules:</p>
<ol>
  <li><strong>Administration &amp; Access Control:</strong> Role-based access control (RBAC), multi-tenant isolation, user audit logging.</li>
  <li><strong>Intelligent Fleet Navigation:</strong> Dynamic multi-robot collision avoidance, topological graph planning, GNSS-denied localization.</li>
  <li><strong>Visitor Engagement Engine:</strong> Personality-driven speech synthesis, adaptive humor scaling, multilingual subtitle rendering.</li>
  <li><strong>Fleet Health Monitoring:</strong> Real-time battery temperature, motor winding currents, and predictive component wear alerts.</li>
  <li><strong>Remote Teleoperation:</strong> Low-latency WebRTC video streaming and emergency joystick override.</li>
  <li><strong>Data Governance &amp; Compliance:</strong> Automated facial redaction, voice distortion, and GDPR Article 17 erasure pipelines.</li>
  <li><strong>Maintenance Lifecycle Management:</strong> Automated trouble-ticketing, OTA firmware rollback, and calibration tracking.</li>
</ol>`,

    // 6.6
    '6.6': `<p>The software user characteristics define technical skill levels, educational backgrounds, and system permissions for operators, technicians, and system administrators.</p>`,

    // 6.7
    '6.7': `<p>The software limitations delineate boundaries such as requiring minimum 5G coverage for remote video teleoperation and maximum supported fleet sizes of 50 active robots per RCC cluster instance.</p>`,

    // 6.8
    '6.8': `<p>The assumptions and external dependencies affecting software operation are detailed below:</p>
<div class="table-caption">Table 6.8.1: Software Assumptions &amp; Dependencies</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Assumption / Dependency</th>
      <th style="width: 70%;">Impact if Invalidated</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Third-party API Availability</strong></td>
      <td>Degradation of real-time translation and POS ticketing sync to cached offline modes.</td>
    </tr>
    <tr>
      <td><strong>Ubuntu 22.04 LTS Kernel</strong></td>
      <td>Requires kernel re-compilation with PREEMPT_RT patch to preserve 100&mu;s motor control loop.</td>
    </tr>
    <tr>
      <td><strong>PostgreSQL 14+ with PostGIS</strong></td>
      <td>Spatial query latency increases from &le;50ms to &gt;500ms without spatial indexing.</td>
    </tr>
  </tbody>
</table>`,

    // 6.9
    '6.9': `<p>The release phasing and requirement apportioning across production iterations are structured as follows:</p>
<div class="table-caption">Table 6.9.1: Implementation Phasing Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Release Phase</th>
      <th style="width: 35%;">Functional Scope</th>
      <th style="width: 40%;">Delivery Target</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Phase 1 (MVP)</strong></td>
      <td>Autonomous SLAM navigation; core audio tour narratives; basic web monitoring.</td>
      <td>Q1 2025 (Pilot testing at Museum)</td>
    </tr>
    <tr>
      <td><strong>Phase 2 (Enhancement)</strong></td>
      <td>Multimodal emotion recognition; dynamic content adaptation; POS integration.</td>
      <td>Q3 2025 (Full commercial launch)</td>
    </tr>
    <tr>
      <td><strong>Phase 3 (Enterprise)</strong></td>
      <td>Multi-attraction fleet federation; predictive maintenance AI; multi-robot collaborative mapping.</td>
      <td>Q1 2026 (Consortium rollout)</td>
    </tr>
  </tbody>
</table>`,

    // 6.10
    '6.10': `<p>The detailed functional requirements for the software management, fleet control, and monitoring subsystems are summarized in the table below:</p>
<div class="table-caption">Table 6.10.0.1: Software Functional Requirements Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 10%;">FR ID</th>
      <th style="width: 8%;">R/CC</th>
      <th style="width: 42%;">Functional Requirement Description</th>
      <th style="width: 12%;">Use Case</th>
      <th style="width: 10%;">Priority</th>
      <th style="width: 18%;">Verification Method</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>FR_12.1</strong></td><td>CC</td><td>The system shall visualize the real-time location and status of all robots on a central dashboard.</td><td>UC_6</td><td>High</td><td>Integration test with live robot telemetry</td></tr>
    <tr><td><strong>FR_13.1</strong></td><td>CC</td><td>The system shall allow authorized operators to remotely take manual teleoperation control over WebRTC.</td><td>UC_6</td><td>High</td><td>Teleoperation latency &amp; safety interlock test</td></tr>
    <tr><td><strong>FR_14.1</strong></td><td>CC</td><td>The system shall enforce role-based access control (RBAC) permitting diagnostic actions only to certified techs.</td><td>UC_7</td><td>Critical</td><td>Penetration testing on unauthorized API endpoints</td></tr>
    <tr><td><strong>FR_15.1</strong></td><td>CC</td><td>The system shall analyze historical telemetry data to predict component failure signatures before breakdown.</td><td>UC_7</td><td>Medium</td><td>Predictive maintenance algorithm validation</td></tr>
    <tr><td><strong>FR_16.1</strong></td><td>CC</td><td>The system shall maintain an immutable, tamper-evident audit log of all administrative commands and safety overrides.</td><td>UC_8</td><td>Critical</td><td>Cryptographic audit verification test</td></tr>
    <tr><td><strong>FR_17.1</strong></td><td>CC</td><td>The system shall compile quarterly regulatory compliance evidence packages formatted per ISO 13482 requirements.</td><td>UC_8</td><td>High</td><td>Automated audit bundle generation audit</td></tr>
    <tr><td><strong>FR_18.1</strong></td><td>CC</td><td>The system shall execute automated database failover with zero transaction loss within &le;30 seconds.</td><td>UC_7</td><td>High</td><td>Simulated database server crash test</td></tr>
  </tbody>
</table>

<h3>6.10.1. External Interface Requirements</h3>
<div class="table-caption">Table 6.10.1.1: External Software Interface Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Interface</th>
      <th style="width: 25%;">Purpose</th>
      <th style="width: 25%;">Source / Destination</th>
      <th style="width: 25%;">Specifications</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Visitor CRM Sync</strong></td>
      <td>Personalization</td>
      <td>CRM &rarr; HTG-RCC</td>
      <td>OAuth 2.0, GDPR compliant</td>
    </tr>
    <tr>
      <td><strong>Diagnostic Upload</strong></td>
      <td>Maintenance Tracking</td>
      <td>Robots &rarr; Cloud Database</td>
      <td>Protobuf via HTTPS, daily batch</td>
    </tr>
  </tbody>
</table>

<h3>6.10.2. Core Functional Processing</h3>
<p>The system executes strict input validation and command filtering on all telemetry streams and user inputs:</p>
<ul>
  <li><strong>Robot Telemetry Validation:</strong> Continuous boundary checks on GPS bounds, battery percentage (0&ndash;100%), and motor temperatures (&le;85&deg;C).</li>
  <li><strong>Operator Authorization:</strong> Every administrative action is validated against Keycloak JWT claims before command dispatch.</li>
  <li><strong>Output Generation:</strong> Telemetry streams are processed into SVG floorplan coordinates, statistical CSV datasets, and PDF executive dashboards.</li>
</ul>

<h3>6.10.3. Usability Requirements</h3>
<div class="table-caption">Table 6.10.3.1: Software Usability Benchmarks</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Attribute</th>
      <th style="width: 45%;">Measurement Criteria</th>
      <th style="width: 30%;">Target Value</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Effectiveness</strong></td><td>Task success rate for emergency teleoperation takeovers</td><td>&ge; 99%</td></tr>
    <tr><td><strong>Efficiency</strong></td><td>Time required to trigger an emergency stop via dashboard</td><td>&le; 0.5 seconds</td></tr>
    <tr><td><strong>Satisfaction</strong></td><td>Post-implementation System Usability Scale (SUS) score</td><td>&ge; 82</td></tr>
    <tr><td><strong>Learnability</strong></td><td>Time for novice operator to achieve operational proficiency</td><td>&le; 2 days</td></tr>
    <tr><td><strong>Harm Avoidance</strong></td><td>Critical operational command misinterpretation rate</td><td>&lt; 0.01%</td></tr>
  </tbody>
</table>

<h3>6.10.4. Performance Requirements</h3>
<div class="table-caption">Table 6.10.4.1: Software Performance Benchmarks</div>
<table>
  <thead>
    <tr>
      <th style="width: 35%;">Metric</th>
      <th style="width: 65%;">Requirement Specification</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>System Capacity</strong></td><td>50 concurrent humanoid robots and 1,000 active web console sessions</td></tr>
    <tr><td><strong>Command Latency</strong></td><td>95% of teleoperation commands executed in &lt; 300 ms end-to-end</td></tr>
    <tr><td><strong>Data Throughput</strong></td><td>10 Mbps dedicated bandwidth allocation per active robot stream</td></tr>
    <tr><td><strong>Map Rendering Time</strong></td><td>&lt; 1.0 second for a 1 km&sup2; complex indoor/outdoor facility map</td></tr>
  </tbody>
</table>

<h3>6.10.5. Software System Attributes</h3>
<div class="table-caption">Table 6.10.5.1: Software System Quality Attributes</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Quality Attribute</th>
      <th style="width: 45%;">Requirement Specification</th>
      <th style="width: 30%;">Verification Method</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Availability</strong></td><td>99.9% uptime during park operating hours (07:00 &ndash; 22:00)</td><td>CloudWatch synthetic monitors</td></tr>
    <tr><td><strong>Maintainability</strong></td><td>Microservice container rebuild and deploy time &le; 10 minutes</td><td>CI/CD automated deployment</td></tr>
    <tr><td><strong>Portability</strong></td><td>Containerized via Docker and orchestrated via Kubernetes (EKS)</td><td>Multi-cloud deployment test</td></tr>
    <tr><td><strong>Security</strong></td><td>End-to-end TLS 1.3 encryption and zero unauthenticated endpoints</td><td>Automated vulnerability scan</td></tr>
  </tbody>
</table>

<h3>6.10.6. Logical Database Requirements</h3>
<p>The database architecture uses polyglot persistence to satisfy high-throughput ingestion and strict relational integrity:</p>
<ul>
  <li><strong>Relational Store (PostgreSQL):</strong> ACID-compliant storage of project metadata, access rights, robot registration, and tour bookings.</li>
  <li><strong>Time-Series Store (InfluxDB):</strong> Ingests 50 Hz robot motor currents, battery voltages, and temperatures with 30-day retention.</li>
  <li><strong>Object Store (AWS S3 Glacier):</strong> Long-term compliant storage of anonymized interaction metrics and 7-year safety logs.</li>
</ul>

<h3>6.10.7. Design Constraints</h3>
<div class="table-caption">Table 6.10.7.1: Software Design Constraints</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Constraint Source</th>
      <th style="width: 70%;">Limitation / Rule</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>ISO 13482:2014</strong></td><td>Software control logic cannot bypass hardwired hardware emergency stop interlocks.</td></tr>
    <tr><td><strong>GDPR Article 35</strong></td><td>Biometric data (facial feature vectors) must never be written to non-volatile disk.</td></tr>
    <tr><td><strong>MISRA C++ 2008</strong></td><td>All critical onboard motion planning C++ code must adhere to MISRA safety guidelines.</td></tr>
  </tbody>
</table>

<h3>6.10.8. Standards Compliance</h3>
<div class="table-caption">Table 6.10.8.1: Standards Compliance Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Standard</th>
      <th style="width: 40%;">Scope</th>
      <th style="width: 30%;">Compliance Measure</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>ISO/IEC 29148:2018</strong></td><td>Requirements engineering processes and documentation structure</td><td>Full structural adherence</td></tr>
    <tr><td><strong>ISO/IEC 27001:2022</strong></td><td>Information security and cloud data governance</td><td>ISMS audit certification</td></tr>
    <tr><td><strong>IEEE 802.11ax</strong></td><td>High-speed Wi-Fi 6E mesh wireless networking</td><td>Wi-Fi Alliance certification</td></tr>
  </tbody>
</table>

<h3>6.10.9. Supporting Information</h3>
<p>All software specifications are traceable bidirectionally through the Requirements Traceability Matrix (RTM) in Section 2, ensuring that every software requirement supports a validated business goal and user use case.</p>`
  };

  console.log(`2. Updating ${Object.keys(section6Updates).length} Section 6 entries in Supabase...`);
  for (const [secId, content] of Object.entries(section6Updates)) {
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

  console.log('Section 6 tables update complete!');
}

updateSection6().catch(console.error);
