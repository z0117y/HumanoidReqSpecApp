import json
import re

with open('c:/Users/zheny/FYP/extracted_guidelines_map.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

def clean_text(t):
    if not t:
        return ""
    t = re.sub(r'[\uf09f\uf0b7\uf0a7\u2022\u25cb\u25cf]', '• ', t)
    t = t.replace('\ufffd', "'")
    t = re.sub(r'[ \t]+', ' ', t)
    t = re.sub(r'•\s+', '• ', t)
    return t.strip()

# Generate guidelinesDB object
entries = {}

# Additional front matter / common tabs
entries["Project Details"] = clean_text(data.get("1", {}).get("guidelines", "Specify the exact metadata for this Document. Ensure version control is strictly adhered to."))
entries["Terms and Definitions"] = clean_text(data.get("1.6", {}).get("guidelines", "Define any specific terms or phrases used in the document that may require clarification by the reader."))
entries["Acronyms and Abbreviations"] = clean_text(data.get("1.7", {}).get("guidelines", "List and explain all acronyms and abbreviations used throughout the document to ensure clarity."))
entries["References"] = "Provides references for compliance with regulations, industry standards, or guidelines."
entries["Compliance"] = clean_text(data.get("1.5.1", {}).get("guidelines", "Provides references for compliance with regulations, industry standards, or guidelines."))
entries["Guidance"] = clean_text(data.get("1.5.2", {}).get("guidelines", "Provide references to documents or standards that serve as non-binding guidance."))
entries["Requirement Traceability Matrix (RTM)"] = "End-to-end forward and backward traceability matrix connecting Business requirements, Stakeholder needs, System specifications, and Software functions."

for sec_id, info in data.items():
    g = clean_text(info['guidelines'])
    title = clean_text(info['title'])
    if g:
        # Key by section ID
        entries[sec_id] = g
        # Key by Title if not already present or if specific
        if title not in entries:
            entries[title] = g

# Output to frontend/src/utils/guidelines.js
js_content = "// Generated from official Humanoid-ReqSpec-Template-v1.5-clear.pdf\n"
js_content += "// Captures full guideline instructions within < > for all sections.\n\n"
js_content += "export const guidelinesDB = " + json.dumps(entries, indent=2, ensure_ascii=False) + ";\n\n"
js_content += """export const getSectionGuideline = (sectionId, sectionTitle) => {
  if (!sectionId && !sectionTitle) return '';
  if (sectionId && guidelinesDB[sectionId]) return guidelinesDB[sectionId];
  if (sectionTitle && guidelinesDB[sectionTitle]) return guidelinesDB[sectionTitle];
  // Normalized lookup
  if (sectionTitle) {
    const clean = sectionTitle.trim();
    if (guidelinesDB[clean]) return guidelinesDB[clean];
  }
  return '';
};
"""

with open('c:/Users/zheny/FYP/frontend/src/utils/guidelines.js', 'w', encoding='utf-8') as f:
    f.write(js_content)

print(f"Successfully generated guidelines.js with {len(entries)} entries.")
