import re
import json

with open('c:/Users/zheny/FYP/extracted_template_text.txt', 'r', encoding='utf-8') as f:
    text = f.read()

start_idx = 19400
end_idx = text.find('Appendix A: Requirements Construct', 20000)
if end_idx == -1:
    end_idx = len(text)

body = text[start_idx:end_idx]

# Strict document order
expected_sections = [
    ('1', 'Project Details'),
    ('1.1', 'Document Identification / Revisions'),
    ('1.2', 'Table of Contents'),
    ('1.3', 'List of Figures'),
    ('1.4', 'List of Tables'),
    ('1.5', 'References'),
    ('1.5.1', 'Compliance'),
    ('1.5.2', 'Guidance'),
    ('1.6', 'Terms and Definitions'),
    ('1.7', 'Acronyms and Abbreviations'),
    ('2', 'Requirement Traceability Matrix (RTM)'),
    ('3', 'Business Requirements Specification (BusinessRS)'),
    ('3.1', 'BusinessRS overview'),
    ('3.2', 'Business purpose'),
    ('3.3', 'Business scope'),
    ('3.4', 'Business overview'),
    ('3.5', 'Major stakeholders'),
    ('3.6', 'Business management requirements'),
    ('3.6.1', 'Business environment'),
    ('3.6.2', 'Mission, goals and objective'),
    ('3.6.3', 'Business model'),
    ('3.6.4', 'Information environment'),
    ('3.7', 'Business operational requirements'),
    ('3.7.1', 'Business processes'),
    ('3.7.2', 'Business operational policies and rules'),
    ('3.7.3', 'Business operational constraints'),
    ('3.7.4', 'Business operational modes and states'),
    ('3.7.5', 'Business operational quality'),
    ('3.7.6', 'Business structure'),
    ('3.8', 'Preliminary operational concept of proposed system'),
    ('3.8.1', 'Preliminary operational concept'),
    ('3.8.2', 'Preliminary operational scenario'),
    ('3.9', 'Project Constraints'),
    ('4', 'Stakeholder Requirements Specification (StakeholderRS)'),
    ('4.1', 'StakeholderRS overview'),
    ('4.2', 'System operational requirements'),
    ('4.2.1', 'System processes'),
    ('4.2.2', 'System operational policies and rules'),
    ('4.2.3', 'System operational constraints'),
    ('4.2.4', 'System operational modes and states'),
    ('4.2.5', 'System operational quality'),
    ('4.3', 'Stakeholders/Users requirements'),
    ('4.4', 'Detailed Life-cycle concepts of proposed system'),
    ('4.4.1', 'Operational concept'),
    ('4.4.2', 'Operational scenarios'),
    ('4.4.3', 'Acquisition concept'),
    ('4.4.4', 'Deployment concept'),
    ('4.4.5', 'Support concept'),
    ('4.4.6', 'Retirement concept'),
    ('5', 'System Requirements Specification (SystemRS)'),
    ('5.1', 'SystemRS Overview'),
    ('5.2', 'System Purpose'),
    ('5.3', 'System Scope'),
    ('5.4', 'System Overview'),
    ('5.4.1', 'System context'),
    ('5.4.2', 'System functions'),
    ('5.4.3', 'User characteristics'),
    ('5.5', 'System requirements'),
    ('5.5.1', 'Existing Humanoid to be used in this project'),
    ('5.5.2', 'Physical Characteristics'),
    ('5.5.2.1', 'Physical requirements'),
    ('5.5.2.2', 'Adaptability requirements'),
    ('5.5.3', 'Hardware Requirement'),
    ('5.5.3.1', 'Head'),
    ('5.5.3.2', 'Body'),
    ('5.5.3.3', 'Arms'),
    ('5.5.3.4', 'Mobile base'),
    ('5.5.4', 'Internal Software requirements'),
    ('5.5.5', 'System Interface requirements'),
    ('5.5.5.1', 'External interface requirements'),
    ('5.5.5.2', 'Internal interface requirements'),
    ('5.5.6', 'Functional requirements'),
    ('5.5.6.1', 'Kinematic and mechanical requirements'),
    ('5.5.6.2', 'Vision, Auditory and Tactile perception requirements'),
    ('5.5.6.3', 'Behavioral and interaction requirements'),
    ('5.5.6.4', 'Task requirements'),
    ('5.5.6.5', 'Other Functional requirements'),
    ('5.5.7', 'Usability requirements'),
    ('5.5.8', 'Performance requirements'),
    ('5.5.9', 'Security requirements'),
    ('5.5.10', 'Safety requirements'),
    ('5.5.11', 'System operations'),
    ('5.5.11.1', 'Human system integration requirements'),
    ('5.5.11.2', 'Maintainability requirements'),
    ('5.5.11.3', 'Reliability requirements'),
    ('5.5.11.4', 'Other quality requirements (Availability, Compatibility, Portability)'),
    ('5.5.12', 'System modes and states'),
    ('5.5.13', 'Environmental requirements'),
    ('5.5.14', 'Information Management requirements'),
    ('5.5.15', 'Policy and regulation requirements'),
    ('5.5.16', 'System life cycle sustainment requirements'),
    ('5.5.17', 'Packaging, handling, shipping and transportation requirements'),
    ('5.6', 'Assumptions and dependencies'),
    ('6', 'Software Requirements Specification (SoftwareRS)'),
    ('6.1', 'SoftwareRS Overview'),
    ('6.2', 'Purpose of the Software Product'),
    ('6.3', 'Scope of the Software Product'),
    ('6.4', 'Software Product Perspective'),
    ('6.4.1', 'System interfaces'),
    ('6.4.2', 'User interfaces'),
    ('6.4.3', 'Hardware interfaces'),
    ('6.4.4', 'Software interfaces'),
    ('6.4.5', 'Communications interfaces'),
    ('6.4.6', 'Memory constraints'),
    ('6.4.7', 'Operations'),
    ('6.4.8', 'Site adaptation requirements'),
    ('6.4.9', 'Interfaces with services'),
    ('6.5', 'Product functions (Summary)'),
    ('6.6', 'User characteristics'),
    ('6.7', 'Limitations'),
    ('6.8', 'Assumptions and dependencies'),
    ('6.9', 'Apportioning of requirements'),
    ('6.10', 'Software requirements'),
    ('6.10.1', 'External Interface'),
    ('6.10.2', 'Functions (Functional requirements related to management and control)'),
    ('6.10.3', 'Usability requirements'),
    ('6.10.4', 'Performance requirements'),
    ('6.10.5', 'Logical database requirements'),
    ('6.10.6', 'Design constraints'),
    ('6.10.7', 'Standards compliance'),
    ('6.10.8', 'Supporting information'),
]

# Sequential search forward from previous position
positions = []
cur_search_pos = 0

for sec_num, title in expected_sections:
    escaped_num = re.escape(sec_num)
    # Search for header
    pattern = rf'(?:^|\r?\n)\s*{escaped_num}\.?\s+'
    matches = list(re.finditer(pattern, body[cur_search_pos:]))
    found = False
    for m in matches:
        match_idx = cur_search_pos + m.start()
        after = body[cur_search_pos + m.end():cur_search_pos + m.end() + 100].lower()
        first_word = title.split()[0].lower().replace('(', '')
        if first_word in after:
            positions.append((match_idx, sec_num, title))
            cur_search_pos = match_idx
            found = True
            break
    if not found and matches:
        words = [w.lower().strip('()') for w in title.split() if len(w) > 3]
        for m in matches:
            match_idx = cur_search_pos + m.start()
            after = body[cur_search_pos + m.end():cur_search_pos + m.end() + 100].lower()
            if any(w in after for w in words):
                positions.append((match_idx, sec_num, title))
                cur_search_pos = match_idx
                found = True
                break
    if not found:
        print(f"NOT FOUND SEQUENTIALLY: {sec_num} {title}")

results = {}
for i in range(len(positions)):
    pos, sec_num, title = positions[i]
    next_pos = positions[i+1][0] if i+1 < len(positions) else len(body)
    sec_chunk = body[pos:next_pos]
    
    # Check for < ... >
    raw_guides = re.findall(r'<([^>]+)>', sec_chunk, flags=re.DOTALL)
    cleaned = []
    for g in raw_guides:
        # Strip page markers
        cg = re.sub(r'---\s*PAGE\s*\d+\s*---\s*\d*', '', g)
        lines = [l.strip() for l in cg.split('\n') if l.strip()]
        line_str = ' '.join(lines)
        if line_str and not (line_str.startswith('State project name') or line_str.startswith('State the acquirer')):
            cleaned.append(line_str)
            
    full_guide = '\n\n'.join(cleaned)
    results[sec_num] = {
        'title': title,
        'guidelines': full_guide
    }

print(f"Total matched sections: {len(results)} / {len(expected_sections)}")
with open('c:/Users/zheny/FYP/extracted_guidelines_map.json', 'w', encoding='utf-8') as out:
    json.dump(results, out, indent=2, ensure_ascii=False)
