const path = require('path');
const fs = require('fs');
const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

async function main() {
  console.log('1. Signing in...');
  await signInUser();

  // Read images and convert to base64 data URLs
  const diagramsDir = path.resolve(__dirname, '../../extracted_diagrams');
  const img1Path = path.join(diagramsDir, 'page_20_Image300.png');
  const img2Path = path.join(diagramsDir, 'page_21_Image302.png');
  const img3Path = path.join(diagramsDir, 'page_22_Image304.png');

  if (!fs.existsSync(img1Path) || !fs.existsSync(img2Path) || !fs.existsSync(img3Path)) {
    console.warn('Diagram images not found in extracted_diagrams. Skipping image embed.');
    return;
  }

  const img1Buf = fs.readFileSync(img1Path);
  const img2Buf = fs.readFileSync(img2Path);
  const img3Buf = fs.readFileSync(img3Path);

  const b64_1 = `data:image/png;base64,${img1Buf.toString('base64')}`;
  const b64_2 = `data:image/png;base64,${img2Buf.toString('base64')}`;
  const b64_3 = `data:image/png;base64,${img3Buf.toString('base64')}`;

  const htmlContent = `
<div style="margin-bottom: 24px;">
  <h4 style="font-size: 11pt; font-weight: 700; color: #1e293b; margin-top: 14px; margin-bottom: 6px;">Scenario SC-1: Peak Season Tour Activation</h4>
  <p style="margin-bottom: 10px; font-size: 10pt; color: #334155;">
    <strong>Traceability to Business Processes:</strong><br>
    <code style="background-color: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 9.5pt;">SC-1 &rarr; BP-2.1 (On-Demand Activation) + BP-2.2 (Adaptive Storytelling)</code>
  </p>
  <figure class="srs-figure" data-caption="Scenario SC-1: Peak Season Tour Activation" data-figure-num="Figure 3.8.2.1" style="text-align: center; margin: 18px 0; page-break-inside: avoid;">
    <img src="${b64_1}" alt="Scenario SC-1: Peak Season Tour Activation" style="max-width: 95%; max-height: 480px; height: auto; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.06); display: inline-block;" />
    <figcaption style="margin-top: 8px; font-size: 10pt; font-weight: bold; color: #1e293b; font-style: italic;">
      Figure 3.8.2.1: Scenario SC-1 - Peak Season Tour Activation
    </figcaption>
  </figure>
</div>

<div style="margin-bottom: 24px;">
  <h4 style="font-size: 11pt; font-weight: 700; color: #1e293b; margin-top: 20px; margin-bottom: 6px;">Scenario SC-2: Storm Emergency Protocol</h4>
  <p style="margin-bottom: 10px; font-size: 10pt; color: #334155;">
    <strong>Traceability to Business Processes:</strong><br>
    <code style="background-color: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 9.5pt;">SC-2 &rarr; BP-2.3 (Emergency Handling)</code>
  </p>
  <figure class="srs-figure" data-caption="Scenario SC-2: Storm Emergency Protocol" data-figure-num="Figure 3.8.2.2" style="text-align: center; margin: 18px 0; page-break-inside: avoid;">
    <img src="${b64_2}" alt="Scenario SC-2: Storm Emergency Protocol" style="max-width: 95%; max-height: 480px; height: auto; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.06); display: inline-block;" />
    <figcaption style="margin-top: 8px; font-size: 10pt; font-weight: bold; color: #1e293b; font-style: italic;">
      Figure 3.8.2.2: Scenario SC-2 - Storm Emergency Protocol
    </figcaption>
  </figure>
</div>

<div style="margin-bottom: 24px;">
  <h4 style="font-size: 11pt; font-weight: 700; color: #1e293b; margin-top: 20px; margin-bottom: 6px;">Scenario SC-3: Personality Hot Update</h4>
  <p style="margin-bottom: 10px; font-size: 10pt; color: #334155;">
    <strong>Traceability to Business Processes:</strong><br>
    <code style="background-color: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 9.5pt;">SC-3 &rarr; BP-1.2 (Personality Configuration)</code>
  </p>
  <figure class="srs-figure" data-caption="Scenario SC-3: Personality Hot Update" data-figure-num="Figure 3.8.2.3" style="text-align: center; margin: 18px 0; page-break-inside: avoid;">
    <img src="${b64_3}" alt="Scenario SC-3: Personality Hot Update" style="max-width: 95%; max-height: 480px; height: auto; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.06); display: inline-block;" />
    <figcaption style="margin-top: 8px; font-size: 10pt; font-weight: bold; color: #1e293b; font-style: italic;">
      Figure 3.8.2.3: Scenario SC-3 - Personality Hot Update
    </figcaption>
  </figure>
</div>
`;

  console.log('2. Updating Section 3.8.2 in Supabase...');
  const { error: updateErr } = await supabase
    .from('document_sections')
    .update({
      content: htmlContent
    })
    .eq('project_id', PROJECT_ID)
    .eq('section_id', '3.8.2');

  if (updateErr) throw updateErr;
  console.log('Successfully updated 3.8.2 with sequence diagram screenshots in Supabase.');

  // Update local cache
  const htgPath = path.resolve(__dirname, 'htg_sections_content.json');
  if (fs.existsSync(htgPath)) {
    const rawJson = JSON.parse(fs.readFileSync(htgPath, 'utf8'));
    if (rawJson['3.8.2']) {
      rawJson['3.8.2'].html_content = htmlContent;
      fs.writeFileSync(htgPath, JSON.stringify(rawJson, null, 2), 'utf8');
      console.log('Updated htg_sections_content.json for 3.8.2!');
    }
  }

  console.log('Done!');
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
