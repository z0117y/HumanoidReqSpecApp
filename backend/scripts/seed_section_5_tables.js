const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

async function updateSection5() {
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

  const section5Updates = {
    // 5.1
    '5.1': `<p>This System Requirements Specification (SystemRS) provides the technical requirements for the development of the Humanoid Tourist Guide (HTG) robotic system. It specifies the system capabilities, hardware interfaces, functional behaviors, and performance constraints necessary to fulfill the operational needs described in the StakeholderRS.</p>`,

    // 5.2
    '5.2': `<p>The purpose of the HTG robotic system is to deliver autonomous, culturally sensitive, and emotionally intelligent guided tours in indoor and outdoor heritage sites, museums, and historical landmark destinations.</p>`,

    // 5.3
    '5.3': `<p>The scope encompasses the complete cyber-physical system, including the humanoid robotic hardware platform, onboard edge perception and navigation computation, human-robot interaction (HRI) multimodal interfaces, and bidirectional teleoperation and telemetry interfaces to the cloud Robot Control Center (RCC).</p>`,

    // 5.4
    '5.4': `<p>This section outlines the high-level architecture of the humanoid system, its operating context, major capabilities, and primary user classes.</p>`,

    // 5.4.1
    '5.4.1': `<p>The system context and interface architecture diagram below illustrates the operational boundary of the HTG robot and its interactions with tourists, maintenance technicians, facility networks, and cloud intelligence services:</p>
${getFig('5.4.1', 0)}
<p><strong>Key Interfaces:</strong></p>
<ol>
  <li><strong>Human-Robot Interface:</strong> Voice commands, 10.1" chest touchscreen, gesture recognition, facial expression display.</li>
  <li><strong>Environmental Sensors:</strong> 3D LiDAR, stereo RGB-D cameras, thermal imaging, 8-channel microphone array, tactile fingertips.</li>
  <li><strong>Network Interfaces:</strong> 5G standalone (SA) cellular link, Wi-Fi 6E mesh connectivity, LoRaWAN emergency fallback.</li>
  <li><strong>Maintenance Interface:</strong> Secure SSH console for diagnostic inspection, encrypted over-the-air (OTA) update daemon.</li>
</ol>`,

    // 5.4.2
    '5.4.2': `<p>The table below summarizes the core system capabilities and technical constraints of the HTG humanoid platform:</p>
<div class="table-caption">Table 5.4.2.1: Core System Functions &amp; Capabilities</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Capability</th>
      <th style="width: 50%;">Description</th>
      <th style="width: 25%;">Constraints</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Autonomous Navigation</strong></td>
      <td>Dynamically plans paths, avoids static and moving obstacles, and traverses complex terrain.</td>
      <td>Max speed: 1.5 m/s; Incline: &le;15&deg;; Step clearance: &le;50 mm</td>
    </tr>
    <tr>
      <td><strong>Multimodal Interaction</strong></td>
      <td>Engages visitors through natural voice, facial expressions, eye gaze, and responsive body gestures.</td>
      <td>Latency &le; 500 ms; 15 languages supported</td>
    </tr>
    <tr>
      <td><strong>Safety Enforcement</strong></td>
      <td>Detects potential hazards, maintains safety distances, and stops immediately when human proximity &lt; 0.5 m.</td>
      <td>Stop response &le; 50 ms; ISO 13482 PLd Category 3 certified</td>
    </tr>
    <tr>
      <td><strong>Adaptive Storytelling</strong></td>
      <td>Tailors narrative depth and pacing based on detected visitor emotion, age group, and crowd density.</td>
      <td>Real-time sentiment valence score &ge; 0.85 F1</td>
    </tr>
    <tr>
      <td><strong>Crowd Monitoring</strong></td>
      <td>Analyzes visitor density, flags safety violations (e.g. climbing exhibits), and generates site heatmaps.</td>
      <td>Tracking capacity: 30+ simultaneous visitors</td>
    </tr>
  </tbody>
</table>`,

    // 5.4.3
    '5.4.3': `<p>The table below classifies the primary user groups and operational roles interacting with the humanoid system:</p>
<div class="table-caption">Table 5.4.3.1: User Characteristics Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 20%;">User Type</th>
      <th style="width: 15%;">Quantity</th>
      <th style="width: 25%;">Location</th>
      <th style="width: 25%;">Interaction Method</th>
      <th style="width: 15%;">Technical Expertise</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Tourists</strong></td>
      <td>500&ndash;2,000 / day</td>
      <td>On-site attractions</td>
      <td>Voice, Touchscreen, Gestures</td>
      <td>Novice / General Public</td>
    </tr>
    <tr>
      <td><strong>Tour Operators</strong></td>
      <td>5&ndash;10 operators</td>
      <td>Control room / On-site</td>
      <td>Web management console</td>
      <td>Moderate (Domain expert)</td>
    </tr>
    <tr>
      <td><strong>Maintenance Techs</strong></td>
      <td>2&ndash;5 technicians</td>
      <td>Maintenance depot</td>
      <td>Direct service port, AR glasses</td>
      <td>Advanced (Robotics tech)</td>
    </tr>
    <tr>
      <td><strong>Content Designers</strong></td>
      <td>2&ndash;4 designers</td>
      <td>Remote office</td>
      <td>Content management portal</td>
      <td>Creative / Non-technical</td>
    </tr>
    <tr>
      <td><strong>Regulators</strong></td>
      <td>1&ndash;2 inspectors</td>
      <td>On-site / Audits</td>
      <td>Audit logs, safety inspection port</td>
      <td>Regulatory / Compliance</td>
    </tr>
  </tbody>
</table>`,

    // 5.5
    '5.5': `<p>This section provides the comprehensive technical requirements for the humanoid robot system, detailing physical, hardware, software, interface, functional, and quality requirements.</p>`,

    // 5.5.1
    '5.5.1': `<p>The humanoid robot (HTG) is developed from scratch for this project. The system does not adapt an existing commercial humanoid platform, but rather incorporates specialized robotic actuators, composite structural materials, and modular sensor payloads customized for tourist guidance operations.</p>`,

    // 5.5.2
    '5.5.2': `<p>The physical characteristics and tourist guide adaptations of the HTG humanoid robot platform are detailed below:</p>
<div class="table-caption">Table 5.5.2.1: Physical Dimensions &amp; Payload Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 10%;">No.</th>
      <th style="width: 35%;">Parameter</th>
      <th style="width: 55%;">Specification / Requirement</th>
    </tr>
  </thead>
  <tbody>
    <tr><td>1</td><td><strong>Height</strong></td><td>160 &ndash; 165 cm (ergonomically matched to average adult eye level)</td></tr>
    <tr><td>2</td><td><strong>Total Mass</strong></td><td>55 &ndash; 60 kg (including batteries and sensors)</td></tr>
    <tr><td>3</td><td><strong>Width / Depth</strong></td><td>Body width: 50 &ndash; 55 cm; Depth: 40 &ndash; 45 cm</td></tr>
    <tr><td>4</td><td><strong>Payload Capacity</strong></td><td>&ge; 5 kg (for sensor expansions and auxiliary tourist payloads)</td></tr>
    <tr><td>5</td><td><strong>Ingress Protection</strong></td><td>IP65 (dust-tight, water-resistant for outdoor mist/light rain)</td></tr>
    <tr><td>6</td><td><strong>Battery Runtime</strong></td><td>&ge; 8 hours continuous operation (3.6 kWh NMC battery pack)</td></tr>
  </tbody>
</table>

<div class="table-caption">Table 5.5.2.2: Tourist Guide Domain Adaptations</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Adaptation Type</th>
      <th style="width: 35%;">Requirement</th>
      <th style="width: 40%;">Implementation</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Aesthetic Form</strong></td>
      <td>Approachable, friendly non-threatening appearance</td>
      <td>Soft-curved rotomolded polymer shell with matte silicone accents</td>
    </tr>
    <tr>
      <td><strong>Public Ergonomics</strong></td>
      <td>Direct viewing angle for children and wheelchair users</td>
      <td>Motorized vertical torso lift (100mm travel) + tiltable head (15-DoF)</td>
    </tr>
    <tr>
      <td><strong>Sunlight Readability</strong></td>
      <td>High-contrast visual feedback in bright outdoor sunlight</td>
      <td>10.1" 1000-nit high-brightness anti-glare capacitive display</td>
    </tr>
    <tr>
      <td><strong>Audio Projection</strong></td>
      <td>Audible guidance across noisy outdoor courtyards</td>
      <td>Directional parabolic speaker array (85 dB @ 1m, &le;1% THD)</td>
    </tr>
  </tbody>
</table>`,

    // 5.5.3
    '5.5.3': `<p>The hardware architecture of the HTG robot consists of four main physical subsystems: Head &amp; Neck, Torso &amp; Body, Arms &amp; Hands, and Mobile Base. The overall conceptual layout is shown in the design generate example below:</p>
${getFig('5.5.3', 0)}

<h3>5.5.3.1. Head and Neck Subsystem</h3>
<div class="table-caption">Table 5.5.3.1: Head &amp; Neck Hardware Components</div>
<table>
  <thead>
    <tr>
      <th style="width: 8%;">No.</th>
      <th style="width: 25%;">Component</th>
      <th style="width: 35%;">Specification</th>
      <th style="width: 32%;">Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>1</td>
      <td><strong>Stereo RGB-D Cameras</strong></td>
      <td>2x Sony IMX585, 4K HDR, 120&deg; FOV</td>
      <td>Visitor tracking, facial expression detection</td>
    </tr>
    <tr>
      <td>2</td>
      <td><strong>Thermal Camera</strong></td>
      <td>FLIR Lepton 3.5 (160x120 radiometric)</td>
      <td>Crowd density, body temperature monitoring</td>
    </tr>
    <tr>
      <td>3</td>
      <td><strong>Microphone Array</strong></td>
      <td>8-channel MEMS array (Knowles SPH0655)</td>
      <td>Directional beamforming, noise cancellation</td>
    </tr>
    <tr>
      <td>4</td>
      <td><strong>Edge AI Accelerator</strong></td>
      <td>Hailo-8 NPU (26 TOPS @ 2.5W)</td>
      <td>Real-time low-latency vision inference</td>
    </tr>
    <tr>
      <td>5</td>
      <td><strong>Facial Actuators</strong></td>
      <td>12 SMA-wire actuators + silicone skin</td>
      <td>Micro-expressions (smile, blink, surprise)</td>
    </tr>
  </tbody>
</table>

<h3>5.5.3.2. Torso / Body Subsystem</h3>
<div class="table-caption">Table 5.5.3.2: Torso / Body Hardware Components</div>
<table>
  <thead>
    <tr>
      <th style="width: 8%;">No.</th>
      <th style="width: 25%;">Component</th>
      <th style="width: 35%;">Specification</th>
      <th style="width: 32%;">Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>1</td>
      <td><strong>360&deg; LiDAR</strong></td>
      <td>Ouster OS2-128 (128 beams, 100m range)</td>
      <td>High-precision environmental mapping &amp; localization</td>
    </tr>
    <tr>
      <td>2</td>
      <td><strong>Touchscreen Display</strong></td>
      <td>10.1" Capacitive IPS (1920x1200, 1000 nits)</td>
      <td>Interactive menu, multilingual subtitles, maps</td>
    </tr>
    <tr>
      <td>3</td>
      <td><strong>Torso Yaw Motor</strong></td>
      <td>Dual Maxon EC-i 90 BLDC (360&deg; continuous)</td>
      <td>Smooth, natural upper-body rotation toward visitors</td>
    </tr>
    <tr>
      <td>4</td>
      <td><strong>Cooling System</strong></td>
      <td>Phase-change vapor chamber + IP68 fans</td>
      <td>Dissipates 450W compute thermal load (-10 to 45&deg;C)</td>
    </tr>
  </tbody>
</table>

<h3>5.5.3.3. Arms and Hands Subsystem</h3>
<div class="table-caption">Table 5.5.3.3: Arms &amp; Hands Hardware Components</div>
<table>
  <thead>
    <tr>
      <th style="width: 8%;">No.</th>
      <th style="width: 25%;">Component</th>
      <th style="width: 35%;">Specification</th>
      <th style="width: 32%;">Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>1</td>
      <td><strong>Arm Actuators</strong></td>
      <td>6-DoF per arm: Maxon EC90 + Harmonic drives</td>
      <td>Smooth communicative gestures, pointing to exhibits</td>
    </tr>
    <tr>
      <td>2</td>
      <td><strong>Torque Sensors</strong></td>
      <td>ATI Mini45 6-axis F/T sensors at wrists</td>
      <td>Safe compliance control, human collision avoidance</td>
    </tr>
    <tr>
      <td>3</td>
      <td><strong>Tactile Fingertips</strong></td>
      <td>SynTouch BioTac SP tactile matrix</td>
      <td>Grip sensitivity, object handover (brochures, tickets)</td>
    </tr>
    <tr>
      <td>4</td>
      <td><strong>Hand Mechanism</strong></td>
      <td>5-finger tendon-driven hand (Faulhaber 0620B)</td>
      <td>Anthropomorphic expressive hand gesturing</td>
    </tr>
  </tbody>
</table>

<h3>5.5.3.4. Mobile Base Subsystem</h3>
<div class="table-caption">Table 5.5.3.4: Mobile Base Hardware Components</div>
<table>
  <thead>
    <tr>
      <th style="width: 8%;">No.</th>
      <th style="width: 25%;">Component</th>
      <th style="width: 35%;">Specification</th>
      <th style="width: 32%;">Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>1</td>
      <td><strong>Base LiDAR</strong></td>
      <td>Ouster OS1-64 (64 beams, 50m range)</td>
      <td>Ground terrain mapping, obstacle avoidance</td>
    </tr>
    <tr>
      <td>2</td>
      <td><strong>Omnidirectional Drive</strong></td>
      <td>4x Mecanum wheels (250mm, polyurethane foam)</td>
      <td>Holonomic zero-turn navigation in crowded spaces</td>
    </tr>
    <tr>
      <td>3</td>
      <td><strong>Drive Motors</strong></td>
      <td>4x Maxon EC90 (500W rated, 4.8kW peak)</td>
      <td>Smooth acceleration, 15&deg; gradeability climbing</td>
    </tr>
    <tr>
      <td>4</td>
      <td><strong>Suspension System</strong></td>
      <td>4-point independent vertical suspension (50mm)</td>
      <td>Vibration dampening across stone cobblestones</td>
    </tr>
  </tbody>
</table>`,

    // 5.5.4
    '5.5.4': `<p>The onboard software architecture consists of four distinct layers operating concurrently:</p>
<div class="table-caption">Table 5.5.4.1: Software Architecture Layers</div>
<table>
  <thead>
    <tr>
      <th style="width: 20%;">Layer</th>
      <th style="width: 35%;">Technology</th>
      <th style="width: 45%;">Non-Functional Requirement</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Operating System</strong></td>
      <td>Ubuntu 22.04 LTS + PREEMPT_RT patch</td>
      <td>Real-time deterministic scheduling: Latency &le; 100 &mu;s for motor control</td>
    </tr>
    <tr>
      <td><strong>Middleware</strong></td>
      <td>ROS 2 Humble + FogROS 2</td>
      <td>Sensor fusion @ 30 Hz; Cloud offloading latency &le; 50 ms</td>
    </tr>
    <tr>
      <td><strong>Data Processing</strong></td>
      <td>Apache Kafka + NVIDIA TensorRT</td>
      <td>Throughput: 10,000 msg/sec; AI model inference latency &le; 50 ms</td>
    </tr>
    <tr>
      <td><strong>Application</strong></td>
      <td>Python 3.10 + C++17 (MISRA compliant)</td>
      <td>Personality engine response &le; 500 ms; Navigation replanning &le; 200 ms</td>
    </tr>
  </tbody>
</table>

<div class="table-caption">Table 5.5.4.2: Critical Navigation &amp; Perception Algorithms</div>
<table>
  <thead>
    <tr>
      <th style="width: 22%;">Function</th>
      <th style="width: 35%;">Algorithm</th>
      <th style="width: 43%;">Non-Functional Requirement</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Path Planning</strong></td>
      <td>Hybrid A* + TEB Local Planner</td>
      <td>Replanning time &le; 200 ms; Dynamic obstacle avoidance @ 1.5 m/s</td>
    </tr>
    <tr>
      <td><strong>Visitor Recognition</strong></td>
      <td>YOLOv7 + DeepSORT</td>
      <td>95% detection accuracy @ 10 m range; 30 fps processing</td>
    </tr>
    <tr>
      <td><strong>Emotion Analysis</strong></td>
      <td>OpenFace + wav2vec 2.0</td>
      <td>Valence / Arousal emotion classification F1-score &ge; 0.85</td>
    </tr>
    <tr>
      <td><strong>Dialogue Management</strong></td>
      <td>Fine-tuned GPT-4 + Rasa NLU</td>
      <td>Response relevance &ge; 90%; Multilingual support: 15 languages</td>
    </tr>
  </tbody>
</table>`,

    // 5.5.5
    '5.5.5': `<p>The system interface specifications detail external and internal communication conduits:</p>

<h3>5.5.5.1. External Interface Requirements</h3>
<p>The external interfaces connect the humanoid robot with cloud AI engines, ticketing databases, and environmental monitoring feeds:</p>
<div class="table-caption">Table 5.5.5.1: External Interface Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">System</th>
      <th style="width: 25%;">Protocol</th>
      <th style="width: 30%;">Data Flow</th>
      <th style="width: 20%;">QoS</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Cloud AI Services</strong></td>
      <td>gRPC over 5G SA</td>
      <td>Sensor streams &rarr; Emotion inference &larr; Dialogue tokens</td>
      <td>Latency &le; 100 ms</td>
    </tr>
    <tr>
      <td><strong>Ticketing System</strong></td>
      <td>REST API (HTTPS)</td>
      <td>Visitor counts &harr; Tour reservations</td>
      <td>99.9% availability</td>
    </tr>
    <tr>
      <td><strong>Weather Service</strong></td>
      <td>MQTT over LoRaWAN</td>
      <td>Real-time precipitation alerts &rarr; Storm Safe mode</td>
      <td>Priority Level 1</td>
    </tr>
    <tr>
      <td><strong>Robot Control Center</strong></td>
      <td>MQTT 5.0 over TLS 1.3</td>
      <td>Bidirectional telemetry &amp; emergency teleoperation</td>
      <td>QoS Level 2</td>
    </tr>
  </tbody>
</table>
${getFig('5.5.5.1', 0)}

<h3>5.5.5.2. Internal Interface Requirements</h3>
<div class="table-caption">Table 5.5.5.2: Internal Inter-Component Interface Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Component Pair</th>
      <th style="width: 30%;">Interface Mechanism</th>
      <th style="width: 40%;">Data Protocol</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Navigation &harr; Perception</strong></td>
      <td>ROS 2 Topics</td>
      <td><code>sensor_msgs/PointCloud2</code></td>
    </tr>
    <tr>
      <td><strong>Personality &harr; Dialogue</strong></td>
      <td>gRPC Channel</td>
      <td><code>text/event-stream</code></td>
    </tr>
    <tr>
      <td><strong>Safety Monitor &harr; Actuators</strong></td>
      <td>Shared Memory Ring Buffer</td>
      <td>Zero-copy custom binary format (&le;1ms latency)</td>
    </tr>
    <tr>
      <td><strong>OTA Agent &harr; Cloud Client</strong></td>
      <td>HTTPS with MQTTS</td>
      <td>CBOR-encoded diff packages (SHA-256 verified)</td>
    </tr>
  </tbody>
</table>
${getFig('5.5.5.2', 0)}`,

    // 5.5.6
    '5.5.6': `<p>The functional requirements matrix maps all system capabilities to their corresponding use cases and verification methods:</p>
<div class="table-caption">Table 5.5.6.1: Functional Requirements Master Matrix</div>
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
    <tr><td><strong>FR_1.1</strong></td><td>R</td><td>The system shall autonomously navigate along predefined tour routes with dynamic obstacle avoidance.</td><td>UC_1</td><td>High</td><td>Demonstration in mock tour environment</td></tr>
    <tr><td><strong>FR_1.2</strong></td><td>R</td><td>The system shall adjust locomotion velocity based on visitor walking pace and crowd density.</td><td>UC_1</td><td>High</td><td>Test with variable pedestrian velocities</td></tr>
    <tr><td><strong>FR_2.1</strong></td><td>R</td><td>The system shall deliver spoken narratives synchronized with visual gestures and touchscreen multimedia.</td><td>UC_2</td><td>High</td><td>Audio-visual sync inspection (&le;50ms)</td></tr>
    <tr><td><strong>FR_2.2</strong></td><td>R</td><td>The system shall dynamically alter narrative humor, complexity, and vocabulary according to detected audience age.</td><td>UC_2</td><td>High</td><td>A/B testing with diverse demographic groups</td></tr>
    <tr><td><strong>FR_3.1</strong></td><td>R</td><td>The system shall immediately halt all motion within 50ms upon detecting human proximity &lt;0.5m.</td><td>UC_3</td><td>Critical</td><td>Hardware emergency stop response test</td></tr>
    <tr><td><strong>FR_3.2</strong></td><td>R</td><td>The system shall broadcast localized warning signals and notify the RCC upon entering an emergency state.</td><td>UC_3</td><td>Critical</td><td>End-to-end alert broadcast verification</td></tr>
    <tr><td><strong>FR_4.1</strong></td><td>CC</td><td>The system shall support secure over-the-air deployment of personality and content update packages.</td><td>UC_4</td><td>Medium</td><td>Cryptographic signature validation test</td></tr>
    <tr><td><strong>FR_4.2</strong></td><td>R</td><td>The system shall install updates without interrupting active visitor tour narrations.</td><td>UC_4</td><td>Medium</td><td>Hot-update stress testing during speech</td></tr>
    <tr><td><strong>FR_5.1</strong></td><td>CC</td><td>The system shall generate automated daily operational analytics reports detailing uptime and visitor satisfaction.</td><td>UC_5</td><td>Medium</td><td>Scheduled reporting pipeline audit</td></tr>
    <tr><td><strong>FR_6.1</strong></td><td>CC</td><td>The system shall render real-time fleet positions, battery states, and thermal loads on an interactive dashboard.</td><td>UC_6</td><td>High</td><td>Live telemetry latency measurement</td></tr>
    <tr><td><strong>FR_7.1</strong></td><td>R</td><td>The system shall support modular hot-swapping of battery packs and sensory components in &le;5 minutes.</td><td>UC_7</td><td>Medium</td><td>Timed field technician replacement drill</td></tr>
    <tr><td><strong>FR_8.1</strong></td><td>R</td><td>The system shall perform automated daily self-checks validating all safety sensors and emergency stop circuits.</td><td>UC_8</td><td>High</td><td>Diagnostic self-test regression run</td></tr>
  </tbody>
</table>

<h3>5.5.6.1. Actuation Subsystem</h3>
<div class="table-caption">Table 5.5.6.1.1: Subsystem Degrees of Freedom &amp; Motion Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 15%;">Subsystem</th>
      <th style="width: 15%;">Degrees of Freedom</th>
      <th style="width: 25%;">Range of Motion (RoM)</th>
      <th style="width: 25%;">Strength / Payload</th>
      <th style="width: 20%;">Durability &amp; Ingress</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Head &amp; Neck</strong></td><td>15 DoF</td><td>Pitch: &plusmn;45&deg;, Yaw: &plusmn;70&deg;, Roll: &plusmn;15&deg;; Eye vergence: &plusmn;30&deg;</td><td>Neck torque: 2.5 N&middot;m; SMA cycles: &gt;1M</td><td>UV-resistant shell; Silicone face</td></tr>
    <tr><td><strong>Torso</strong></td><td>4 DoF</td><td>360&deg; Yaw; 100mm Z-lift; &plusmn;10&deg; Pitch; &plusmn;8&deg; Roll</td><td>Torso payload: &ge;5 kg; 20G crash protection</td><td>IP65 rating; STF impact panels</td></tr>
    <tr><td><strong>Arms</strong></td><td>12 DoF (6x2)</td><td>Shoulder: 0-120&deg;; Elbow: 0-140&deg;; Wrist: &plusmn;90&deg;</td><td>Continuous arm payload: 3.5 kg</td><td>Carbon fiber PEEK; Self-healing skin</td></tr>
    <tr><td><strong>Hands</strong></td><td>24 DoF (12x2)</td><td>Individual finger flexion: 0-90&deg;; Opposable thumb</td><td>Grip force: 15 N; Fine pinch: 0.01 N</td><td>IP67 fingertips; Tactile matrix</td></tr>
    <tr><td><strong>Mobile Base</strong></td><td>7 DoF</td><td>Holonomic omnidirectional translation (X, Y, &theta;)</td><td>Climbing grade: 15&deg;; 4.8 kW peak drive</td><td>IP68 rating; Polyurethane wheels</td></tr>
    <tr><td><strong>System Total</strong></td><td><strong>62 DoF</strong></td><td>Full human-like expressive mobility</td><td>Battery: 3.6 kWh NMC; 5s supercap backup</td><td>-10&deg;C to 50&deg;C operational range</td></tr>
  </tbody>
</table>

<h3>5.5.6.2. Perception Subsystem</h3>
<div class="table-caption">Table 5.5.6.2.1: Vision, Auditory &amp; Tactile Perception Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 18%;">Perception Modality</th>
      <th style="width: 24%;">Hardware Specifications</th>
      <th style="width: 22%;">Performance Requirements</th>
      <th style="width: 22%;">Processing Algorithm</th>
      <th style="width: 14%;">Robustness</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>RGB-D Vision</strong></td><td>2x Sony IMX585 (4K HDR)</td><td>Depth accuracy: &le;1cm @ 5m; 60 fps</td><td>Stereo BM + TensorRT depth</td><td>Anti-glare, IP65</td></tr>
    <tr><td><strong>Thermal Vision</strong></td><td>FLIR Lepton 3.5 (160x120)</td><td>Thermal sensitivity: &lt;50 mK; -10 to 400&deg;C</td><td>Radiometric thermal thresholding</td><td>Sealed housing</td></tr>
    <tr><td><strong>LiDAR Perception</strong></td><td>Ouster OS2-128 + OS1-64</td><td>Obstacle resolution: 1cm; Mapping &lt;3cm</td><td>Kalman filtering + DBSCAN</td><td>Rain/dust filter</td></tr>
    <tr><td><strong>Auditory Array</strong></td><td>8-ch MEMS Knowles SPH0655</td><td>WER &le; 8% @ 3m; Noise reduction: 20dB</td><td>Adaptive beamforming + DSP</td><td>Wind-noise mesh</td></tr>
    <tr><td><strong>Tactile Sensing</strong></td><td>SynTouch BioTac SP</td><td>Sensitivity: 0.01 N; Texture accuracy &gt;90%</td><td>Vibrotactile FFT spectral analysis</td><td>IP67 silicone</td></tr>
    <tr><td><strong>Contact Sensing</strong></td><td>ATI Mini45 6-axis F/T</td><td>Collision latency &lt;50ms; &plusmn;0.5N resolution</td><td>Admittance control safe compliance</td><td>5-500Hz damp</td></tr>
  </tbody>
</table>

<h3>5.5.6.3. Interaction &amp; Behavior Subsystem</h3>
<div class="table-caption">Table 5.5.6.3.1: Behavioral Interaction Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 18%;">Interaction Domain</th>
      <th style="width: 14%;">FR_BI_ID</th>
      <th style="width: 34%;">Functional Requirements</th>
      <th style="width: 34%;">Technical Specifications</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Speech Synthesis</strong></td><td>FR_BI_1.1</td><td>Natural conversational intonation across 15 languages</td><td>CS48L52 DSP + Tacotron 2 neural TTS</td></tr>
    <tr><td><strong>Gaze Control</strong></td><td>FR_BI_3.1</td><td>Sustain eye contact 60-70% of conversation time</td><td>Eye vergence &plusmn;15&deg;; LiDAR attention tracking</td></tr>
    <tr><td><strong>Crowd Navigation</strong></td><td>FR_BI_4.1</td><td>Safely navigate visitor densities &gt; 1.5 persons / m&sup2;</td><td>OS2-128 LiDAR + D455 stereo SLAM (3cm accuracy)</td></tr>
    <tr><td><strong>Object Handover</strong></td><td>FR_BI_5.1</td><td>Force-controlled brochure exchange with tourists</td><td>BioTac SP slip detection + ATI torque control</td></tr>
    <tr><td><strong>Error Recovery</strong></td><td>FR_BI_9.1</td><td>Case-based reasoning resolving 80% of recurrent errors</td><td>Cloud CBR engine with 1,000+ indexed scenarios</td></tr>
  </tbody>
</table>

<h3>5.5.6.4. Task Requirements</h3>
<div class="table-caption">Table 5.5.6.4.1: Autonomous Task Levels</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Task Category</th>
      <th style="width: 40%;">Requirements Traceability</th>
      <th style="width: 30%;">Autonomy Level</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Guided Tour Navigation</strong></td><td>FR_1.1, FR_1.2</td><td>Level 4 (High Autonomy)</td></tr>
    <tr><td><strong>Adaptive Storytelling</strong></td><td>FR_2.1, FR_2.2</td><td>Level 4 (High Autonomy)</td></tr>
    <tr><td><strong>Emergency Stop &amp; Safety</strong></td><td>FR_3.1, FR_3.2</td><td>Level 5 (Full Autonomy)</td></tr>
    <tr><td><strong>Personality Package Update</strong></td><td>FR_4.1, FR_4.2</td><td>Level 3 (Conditional Autonomy)</td></tr>
    <tr><td><strong>Diagnostic Self-Checks</strong></td><td>FR_8.1</td><td>Level 5 (Full Autonomy)</td></tr>
  </tbody>
</table>

<h3>5.5.6.5. Power Management Subsystem</h3>
<div class="table-caption">Table 5.5.6.5.1: Concurrent Operation Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Primary Task</th>
      <th style="width: 45%;">Compatible Secondary Tasks</th>
      <th style="width: 30%;">Performance Guarantee</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Navigation</strong></td><td>Narration, Emotion tracking, Crowd analytics</td><td>CPU utilization &le;80%; Motion jerk &le;0.5m/s&sup3;</td></tr>
    <tr><td><strong>Touchscreen Q&amp;A</strong></td><td>Visitor Q&amp;A, AR media display</td><td>Screen response latency &le; 100 ms</td></tr>
    <tr><td><strong>Data Upload</strong></td><td>All non-safety background tasks</td><td>Bandwidth throttled &le; 10% of total</td></tr>
    <tr><td><strong>Emergency Handling</strong></td><td>NONE (exclusive resource preemption)</td><td>100% system resources dedicated</td></tr>
  </tbody>
</table>`,

    // 5.5.7
    '5.5.7': `<p>The usability requirements and human factors validation criteria are detailed below:</p>
<div class="table-caption">Table 5.5.7.1: Usability Quality Attributes</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Attribute</th>
      <th style="width: 45%;">Requirement Specification</th>
      <th style="width: 30%;">Validation Method</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Learnability</strong></td><td>First-time users shall complete tour activation in &le; 2 attempts</td><td>Unassisted completion test (&ge;95%)</td></tr>
    <tr><td><strong>Efficiency</strong></td><td>Average voice command response time &le; 1.5 seconds</td><td>Benchmarking across 200 tourists</td></tr>
    <tr><td><strong>Memorability</strong></td><td>Infrequent users recall core commands after 30-day gap (&ge;90% retention)</td><td>Delayed recall testing</td></tr>
    <tr><td><strong>Error Rate</strong></td><td>Critical interaction errors &le; 1 per 1,000 tourist encounters</td><td>Automated session error audit</td></tr>
    <tr><td><strong>Satisfaction</strong></td><td>System Usability Scale (SUS) score &ge; 85</td><td>Post-tour questionnaire</td></tr>
  </tbody>
</table>`,

    // 5.5.8
    '5.5.8': `<p>The system performance metrics under nominal and peak load conditions are detailed below:</p>
<div class="table-caption">Table 5.5.8.1: System Performance Metrics</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Metric</th>
      <th style="width: 40%;">Requirement Specification</th>
      <th style="width: 30%;">Measurement Method</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Tour Activation Latency</strong></td><td>&le; 3 minutes (95th percentile)</td><td>Time from QR scan to guide arrival</td></tr>
    <tr><td><strong>Navigation Speed</strong></td><td>Nominal: 0.8 m/s; Maximum: 1.5 m/s</td><td>Laser velocimetry measurement</td></tr>
    <tr><td><strong>SLAM Drift Error</strong></td><td>&le; 2 cm per 100 meters traversed</td><td>Total station ground truth survey</td></tr>
    <tr><td><strong>Continuous Runtime</strong></td><td>&ge; 8 hours on single charge</td><td>Full-duty load cycle testing</td></tr>
    <tr><td><strong>Emergency Braking Distance</strong></td><td>&le; 0.35 m at maximum speed (1.5 m/s)</td><td>High-speed optical tracking</td></tr>
  </tbody>
</table>`,

    // 5.5.9
    '5.5.9': `<p>The cybersecurity, data protection, and cryptographic controls implemented on the robot are detailed below:</p>
<div class="table-caption">Table 5.5.9.1: Security &amp; Cryptographic Controls</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Domain</th>
      <th style="width: 45%;">Security Standard / Requirement</th>
      <th style="width: 30%;">Verification Method</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Data Privacy</strong></td><td>GDPR Art. 35 DPIA: Face blurring &amp; voice distortion before upload</td><td>Automated PII leak audit</td></tr>
    <tr><td><strong>Hardware Security</strong></td><td>TPM 2.0 cryptoprocessor for secure boot and key storage</td><td>FIPS 140-3 Level 2 evaluation</td></tr>
    <tr><td><strong>Network Transit</strong></td><td>TLS 1.3 encryption for all external MQTT and gRPC traffic</td><td>Wireshark packet inspection</td></tr>
    <tr><td><strong>Firmware Integrity</strong></td><td>Cryptographically signed OTA packages (SHA-256 with RSA-4096)</td><td>Tamper injection validation</td></tr>
  </tbody>
</table>`,

    // 5.5.10
    '5.5.10': `<p>The system safety requirements comply with the ISO 13482 safety standard for personal care robots:</p>
<div class="table-caption">Table 5.5.10.1: ISO 13482 Safety Functions</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Safety Function</th>
      <th style="width: 45%;">ISO 13482 Requirement</th>
      <th style="width: 30%;">Implementation Mechanism</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Proximity Limitation</strong></td><td>Maintain protective separation distance &ge; 0.5m</td><td>Dual LiDAR + Ultrasonic rings</td></tr>
    <tr><td><strong>Emergency Stop</strong></td><td>Category 0 / Category 1 stop per IEC 60204-1</td><td>Hardwired e-stop mushroom button</td></tr>
    <tr><td><strong>Speed &amp; Separation</strong></td><td>Dynamically reduce speed as obstacles approach</td><td>Dynamic braking zone envelopes</td></tr>
    <tr><td><strong>Stability Enforcement</strong></td><td>Prevent tip-over on inclines up to 15&deg;</td><td>Active IMU center-of-mass balancing</td></tr>
  </tbody>
</table>`,

    // 5.5.11
    '5.5.11': `<p>The operational specifications for human system integration, maintainability, reliability, and service quality are detailed in the tables below:</p>

<h3>5.5.11.1. Human System Integration</h3>
<div class="table-caption">Table 5.5.11.1.1: Human System Integration (HSI) Requirements</div>
<table>
  <thead>
    <tr><th style="width: 30%;">HSI Dimension</th><th style="width: 70%;">Specification</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>Anthropometry</strong></td><td>Design dimensions compatible with 5th to 95th percentile adults and children &ge;6 years.</td></tr>
    <tr><td><strong>Physical Controls</strong></td><td>Dual emergency stop buttons mounted on shoulders, reachable from any approach angle.</td></tr>
    <tr><td><strong>Cognitive Workload</strong></td><td>Operator dashboard alerts categorized into three distinct auditory tones based on severity.</td></tr>
  </tbody>
</table>

<h3>5.5.11.2. Maintainability</h3>
<div class="table-caption">Table 5.5.11.2.1: Maintainability &amp; Service Metrics</div>
<table>
  <thead>
    <tr><th style="width: 40%;">Maintenance Metric</th><th style="width: 30%;">Target Value</th><th style="width: 30%;">Measurement</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>Mean Time To Repair (MTTR)</strong></td><td>&le; 30 minutes</td><td>Field servicing records</td></tr>
    <tr><td><strong>Battery Pack Swap Time</strong></td><td>&le; 3 minutes</td><td>Quick-release latch drill</td></tr>
    <tr><td><strong>Sensor Module Calibration</strong></td><td>&le; 10 minutes</td><td>Automated calibration target</td></tr>
  </tbody>
</table>

<h3>5.5.11.3. Reliability</h3>
<div class="table-caption">Table 5.5.11.3.1: Reliability &amp; MTBF Targets</div>
<table>
  <thead>
    <tr><th style="width: 40%;">Reliability Metric</th><th style="width: 30%;">Target Value</th><th style="width: 30%;">Measurement</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>Mean Time Between Failures (MTBF)</strong></td><td>&ge; 2,500 operating hours</td><td>Accelerated life testing</td></tr>
    <tr><td><strong>System Availability</strong></td><td>&ge; 99.5%</td><td>Fleet monitoring logs</td></tr>
    <tr><td><strong>Autonomous Disengagement Rate</strong></td><td>&le; 0.1 per km traversed</td><td>Field operational tracking</td></tr>
  </tbody>
</table>

<h3>5.5.11.4. Other Quality Requirements</h3>
<div class="table-caption">Table 5.5.11.4.1: Availability &amp; Interoperability Specifications</div>
<table>
  <thead>
    <tr><th style="width: 30%;">Quality Dimension</th><th style="width: 70%;">Specification</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>POS Interoperability</strong></td><td>Certified plug-and-play integration with Ticketmaster, Square, and Clover API systems.</td></tr>
    <tr><td><strong>Network Handover</strong></td><td>Seamless zero-packet-loss handover between 5G cellular and Wi-Fi 6E mesh routers (&le;50ms).</td></tr>
  </tbody>
</table>`,

    // 5.5.12
    '5.5.12': `<p>The complete system state transition table details transitions between operational and emergency modes:</p>
<div class="table-caption">Table 5.5.12.1: System State Transition Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 20%;">Current State</th>
      <th style="width: 30%;">Trigger / Event</th>
      <th style="width: 20%;">Next State</th>
      <th style="width: 30%;">Safety Actions Taken</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Idle / Docked</strong></td><td>Tour booking received &amp; battery &ge;40%</td><td>Standby</td><td>Run self-test; release dock latch</td></tr>
    <tr><td><strong>Standby</strong></td><td>Visitor initiates tour</td><td>Guiding</td><td>Engage navigation; start greeting</td></tr>
    <tr><td><strong>Guiding</strong></td><td>Battery &lt;30%</td><td>Eco Mode</td><td>Dim screen; cap speed @ 0.75 m/s</td></tr>
    <tr><td><strong>Guiding</strong></td><td>Human proximity &lt;0.5m</td><td>E-Stop Hold</td><td>Cut motor power; sounding chime</td></tr>
    <tr><td><strong>Any State</strong></td><td>Heavy rain (&gt;5mm/hr) detected</td><td>Storm Safe</td><td>Auto-navigate to nearest canopy/dock</td></tr>
    <tr><td><strong>E-Stop Hold</strong></td><td>Obstacle clears for &gt;3 seconds</td><td>Guiding</td><td>Gradual acceleration resume</td></tr>
  </tbody>
</table>`,

    // 5.5.13
    '5.5.13': `<p>The environmental operating limits and durability thresholds are detailed below:</p>
<div class="table-caption">Table 5.5.13.1: Operating Environmental Tolerances</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Environment Factor</th>
      <th style="width: 45%;">Operating Tolerance</th>
      <th style="width: 30%;">Compliance Standard</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Temperature</strong></td><td>-10&deg;C to +45&deg;C operational; -25&deg;C to +60&deg;C storage</td><td>IEC 60068-2-1 / 60068-2-2</td></tr>
    <tr><td><strong>Relative Humidity</strong></td><td>5% to 95% non-condensing</td><td>IEC 60068-2-78</td></tr>
    <tr><td><strong>Water &amp; Dust Ingress</strong></td><td>IP65 total chassis; IP68 mobile base &amp; wheel hubs</td><td>IEC 60529</td></tr>
    <tr><td><strong>Electromagnetic EMC</strong></td><td>Radiated emissions compliance (80 MHz &ndash; 6 GHz)</td><td>EN 61000-6-2 / EN 61000-6-4</td></tr>
  </tbody>
</table>`,

    // 5.5.14
    '5.5.14': `<p>The information management and data governance requirements are detailed below:</p>
<div class="table-caption">Table 5.5.14.1: Data Governance &amp; Lifecycle Management</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Data Category</th>
      <th style="width: 35%;">Retention Period</th>
      <th style="width: 40%;">Storage &amp; Encryption Mechanism</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Raw Camera Streams</strong></td><td>Purged immediately (&le;24 hours)</td><td>Volatile RAM ring buffer; no disk write</td></tr>
    <tr><td><strong>Anonymized Interaction Logs</strong></td><td>90 days</td><td>AES-256 encrypted on AWS S3 Glacier</td></tr>
    <tr><td><strong>Safety Incident Telemetry</strong></td><td>7 years</td><td>Immutable Write-Once-Read-Many (WORM) storage</td></tr>
    <tr><td><strong>Robot SLAM Maps</strong></td><td>Indefinite (updated weekly)</td><td>Encrypted PostgreSQL database with GIS extension</td></tr>
  </tbody>
</table>`,

    // 5.5.15
    '5.5.15': `<p>The regulatory and statutory standards compliance matrix is summarized below:</p>
<div class="table-caption">Table 5.5.15.1: Regulatory Compliance Matrix</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Domain</th>
      <th style="width: 25%;">Standard</th>
      <th style="width: 50%;">Compliance Measure</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Robotic Safety</strong></td><td>ISO 13482:2014</td><td>PLd Category 3 safety architecture certification</td></tr>
    <tr><td><strong>Information Security</strong></td><td>ISO/IEC 27001:2022</td><td>ISMS audit controls; quarterly penetration tests</td></tr>
    <tr><td><strong>Data Privacy</strong></td><td>GDPR / CCPA</td><td>Automated facial blurring and voice obfuscation</td></tr>
    <tr><td><strong>Accessibility</strong></td><td>WCAG 2.1 AA</td><td>High-contrast screen display; audio subtitle captions</td></tr>
  </tbody>
</table>`,

    // 5.5.16
    '5.5.16': `<p>The life cycle sustainment, spare parts provisioning, and obsolescence management requirements are detailed below:</p>
<div class="table-caption">Table 5.5.16.1: Life Cycle Sustainment Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Sustainment Area</th>
      <th style="width: 70%;">Specification</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Spare Parts Availability</strong></td><td>Critical wear components (Mecanum rollers, harmonic drives) stocked locally for &ge;7 years.</td></tr>
    <tr><td><strong>Battery Pack Replacement</strong></td><td>Modular swappable battery pack with standardized pinouts across all fleet units.</td></tr>
    <tr><td><strong>Obsolescence Monitoring</strong></td><td>Annual review of compute SOCs and sensor components with 18-month redesign runway.</td></tr>
  </tbody>
</table>`,

    // 5.5.17
    '5.5.17': `<p>The packaging, handling, shipping, and transportation requirements are detailed below:</p>
<div class="table-caption">Table 5.5.17.1: Packaging &amp; Shipping Specifications</div>
<table>
  <thead>
    <tr>
      <th style="width: 30%;">Parameter</th>
      <th style="width: 70%;">Specification</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Shipping Crate</strong></td><td>Custom ATA 300 Category 1 heavy-duty flight case with high-density EVA shock foam.</td></tr>
    <tr><td><strong>Shock Limits</strong></td><td>Max impact acceleration &le; 15G in any axis during transport (drop tested from 0.8m).</td></tr>
    <tr><td><strong>Lifting Mechanism</strong></td><td>Dedicated hoisting eye-bolts on chassis shoulders rated for &ge; 250 kg lifting capacity.</td></tr>
  </tbody>
</table>`,

    // 5.6
    '5.6': `<p>The external assumptions and dependencies affecting the system requirements are detailed below:</p>
<div class="table-caption">Table 5.6.1: External System Dependencies</div>
<table>
  <thead>
    <tr>
      <th style="width: 25%;">Dependency</th>
      <th style="width: 45%;">Impact if Unavailable</th>
      <th style="width: 30%;">Mitigation Strategy</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>5G Cellular Coverage</strong></td>
      <td>Cloud AI fallback; increased on-robot compute load</td>
      <td>Automatic handover to local Wi-Fi 6E mesh network</td>
    </tr>
    <tr>
      <td><strong>RTK-GPS Correction Feed</strong></td>
      <td>Reduced outdoor localization accuracy (&plusmn;1m drift)</td>
      <td>Fallback to 3D LiDAR SLAM map matching (&le;5cm accuracy)</td>
    </tr>
    <tr>
      <td><strong>NVIDIA Jetson / Orin SoCs</strong></td>
      <td>Halted production pipeline</td>
      <td>Dual-sourcing architecture with Hailo-8 NPU offloading</td>
    </tr>
  </tbody>
</table>`
  };

  console.log(`2. Updating ${Object.keys(section5Updates).length} Section 5 entries in Supabase...`);
  for (const [secId, content] of Object.entries(section5Updates)) {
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

  console.log('Section 5 tables update complete!');
}

updateSection5().catch(console.error);
