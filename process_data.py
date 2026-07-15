import os
import csv
import json

base_dir = "data_repo"
output_file = "data.json"

def main():
    problems = {}
    companies_set = set()
    topics_set = set()

    for company in os.listdir(base_dir):
        company_dir = os.path.join(base_dir, company)
        if not os.path.isdir(company_dir) or company.startswith("."):
            continue
        
        csv_file = os.path.join(company_dir, "5. All.csv")
        if not os.path.exists(csv_file):
            continue
        
        companies_set.add(company)
        
        with open(csv_file, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                title = row.get("Title", "").strip()
                if not title:
                    continue
                link = row.get("Link", "").strip()
                difficulty = row.get("Difficulty", "").strip()
                topics_str = row.get("Topics", "")
                
                topics = [t.strip() for t in topics_str.split(',')] if topics_str else []
                
                cleaned_topics = []
                for t in topics:
                    if t:
                        cleaned_topics.append(t)
                        topics_set.add(t)
                
                if link not in problems:
                    problems[link] = {
                        "title": title,
                        "link": link,
                        "difficulty": difficulty,
                        "topics": cleaned_topics,
                        "companies": []
                    }
                
                if company not in problems[link]["companies"]:
                    problems[link]["companies"].append(company)

    problem_list = list(problems.values())
    # Sort problems by difficulty or title
    problem_list.sort(key=lambda x: x["title"])

    output_data = {
        "problems": problem_list,
        "companies": sorted(list(companies_set)),
        "topics": sorted(list(topics_set))
    }

    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(output_data, f)

    print(f"Processed {len(problem_list)} unique problems.")
    print(f"Found {len(companies_set)} companies.")
    print(f"Found {len(topics_set)} topics.")

if __name__ == "__main__":
    main()
