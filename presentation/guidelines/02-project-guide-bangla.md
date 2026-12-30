# LetMeApply AI: এক বছরের প্রজেক্ট গাইড

Semester 6 ও 7, শিক্ষাবর্ষ 2026–27, Computer Science and Engineering

এই গাইড বানানো হয়েছে কলেজের নিয়মের PDF, এখনকার কোড আর আপনার approval স্লাইড মিলিয়ে। যে অংশ শিক্ষককে দেখাবেন বা বলবেন, সেগুলো ইংরেজিতে লেখা আছে।

## ১. এক নজরে

- **প্রজেক্টটা নেওয়া যায়।** সমস্যা বাস্তব, আর AI ও Automation কলেজের পছন্দের বিষয়ের মধ্যে আছে।
- **সবচেয়ে বড় ঝুঁকি:** অ্যাপটা আগেই অনেকটা তৈরি। শিক্ষক জানতে চাইবেন, এক বছরে নতুন কী হবে।
- **উত্তর:** এখনকার অ্যাপ হলো শুরু (Version 1.0)। নতুন কাজ দুটো: Semester 6-এ নিজেদের বানানো **Job Matcher**, আর Semester 7-এ **Form Assistant**।
- **Title আর টিম একবার জমা দিলে বদলানো যাবে না।** এই দুটো ঠিক করতে সময় নিন।

## ২. কলেজের নিয়মের সঙ্গে মিল

| নিয়ম (PDF-এর অংশ) | এখনকার অবস্থা | কী করবেন |
|---|---|---|
| টিমে সর্বোচ্চ ৪ জন, পরে বদল নেই (1) | টিম ঠিক হয়নি | সবার কাজ আগে ঠিক করে তারপর জমা দিন |
| Title পরে বদলানো যাবে না (1.4) | স্লাইডে একটা নাম আছে | ৩ নম্বর অংশের নাম দেখুন |
| বাস্তব সমস্যা ও নতুনত্ব (2.1, 2.2) | সমস্যা পরিষ্কার | নতুনত্ব আলাদা স্লাইডে দেখান |
| সাধারণ প্রজেক্ট নয় (2.3) | শুধু "job tracker" বললে সাধারণ শোনাবে | Matcher আর Form Assistant সামনে রাখুন |
| দুই সেমিস্টারের মতো কাজ (2.4) | নতুন অংশে আছে | ৭ নম্বর অংশের পরিকল্পনা দেখান |
| ছোট বদল করে major project নয় (2.6) | **ঝুঁকি আছে** | কোনটা আগের আর কোনটা নতুন, লিখে দিন |
| Semester 7-এ বড় অগ্রগতি (2.7) | Form Assistant | Semester 6-এ এটা শেষ করে ফেলবেন না |
| আগের কাজ ও রেফারেন্স স্বীকার (9.5) | লেখা নেই | ১১ নম্বর অংশের লেখাটা ব্যবহার করুন |
| GitHub-এ কাজের রেকর্ড (9.3) | repo আছে | প্রত্যেকে নিজের অ্যাকাউন্ট থেকে commit করবেন |
| গাইডের সঙ্গে মিটিংয়ের geotag ছবি (9.1) | গাইড পাওয়ার পরে | প্রতি মিটিংয়ে ছবি ও ৩ লাইনের নোট রাখুন |

Hardware বাধ্যতামূলক নয়। PDF-এ লেখা "wherever applicable"।

## ৩. প্রজেক্টের নাম

আমার পরামর্শ:

> **LetMeApply AI: Explainable Job Matching and User-Approved Application Automation Using NLP and MCP**

কেন এই নাম:

- এতে দুই সেমিস্টারের দুটো কাজই আছে।
- "Explainable" আর "User-Approved" আপনার আসল পার্থক্য।
- যা বানাবেন না, এমন কিছুর কথা নেই। নাম বদলানো যায় না বলে এটা জরুরি।

নামে "Agentic AI Platform" বা "Persistent Career Memory" রাখবেন না। শিক্ষক প্রতিটা শব্দের মানে জিজ্ঞেস করতে পারেন, আর বছর শেষে সেটা দেখাতেও হবে।

## ৪. কোনটা আগের, কোনটা নতুন

| আগে থেকেই আছে (Version 1.0) | এক বছরে নতুন হবে |
|---|---|
| লগইন, প্রোফাইল, resume রাখা | Resume থেকে skill ও অভিজ্ঞতা আলাদা করা |
| আবেদন ট্র্যাক করা, একই চাকরি দুবার ধরলে সতর্ক করা | চাকরির বিবরণ থেকে শর্ত আলাদা করা |
| ১৫টি MCP tool, OAuth অনুমতি | অর্থ বুঝে মেলানো (Semantic Matching) |
| হুবহু শব্দ মিলিয়ে skill match | কেন মিলল, resume-এর লাইনসহ দেখানো |
| Form history হাতে বা AI দিয়ে লেখা | Chrome extension দিয়ে ফর্মের খসড়া |
| ১৩টি automated test | মেপে দেখা ফলাফল ও ব্যবহারকারীর পরীক্ষা |

এখনকার skill match শুধু হুবহু একই শব্দ ধরে। চাকরিতে "Build web APIs" আর resume-এ "Created a REST service" থাকলে মিল পায় না। **এই দুর্বলতাই আপনার গবেষণার শুরু।** এটাকে baseline ধরে নতুন matcher কতটা ভালো, তা মেপে দেখাবেন।

## ৫. কী বানাবেন, কী বাদ দেবেন

**অবশ্যই বানাবেন**

1. Resume ও Job Description থেকে তথ্য আলাদা করা
2. অর্থ বুঝে job ranking
3. প্রতিটা মিলের প্রমাণ আর skill gap দেখানো
4. Chrome extension: ফর্ম পড়া, খসড়া দেওয়া, অজানা ঘর খালি রাখা
5. জমা দেওয়ার আগে ব্যবহারকারীর অনুমতি
6. মাপা ফলাফল

**সময় থাকলে:** interview প্রস্তুতি, আরও ধরনের ফর্ম।

**এখন বাদ দিন**

- **নিজে নিজে চাকরি খোঁজা:** অনেক সাইটের নিয়মে বাধা আছে, আর সাইট বদলালেই নষ্ট হয়।
- **Gmail যোগ করা:** ইমেইল পড়ার অনুমতি সংবেদনশীল। Google-এর যাচাইও লাগতে পারে।
- **Vector Database:** কয়েকশো চাকরির জন্য দরকার নেই, সরাসরি cosine similarity যথেষ্ট।
- **নিজে নিজে Submit:** এটা "User-Approved" কথার উল্টো।

ছয়টা কাজ ভালোভাবে শেষ করা বারোটা অর্ধেক কাজের চেয়ে ভালো।

## ৬. নিজেদের AI অংশ কীভাবে কাজ করবে

শিক্ষক জিজ্ঞেস করবেন, "Where is your own AI?" Matcher-ই তার উত্তর।

1. Resume ও Job Description ছোট ছোট বাক্যে ভাগ হবে।
2. Sentence Transformer প্রতিটা বাক্যকে সংখ্যার তালিকায় (vector) বদলাবে।
3. Cosine similarity দিয়ে সবচেয়ে কাছের resume লাইন বের হবে।
4. জরুরি শর্ত বেশি গুরুত্ব পাবে, তারপর মোট স্কোর হবে।
5. স্ক্রিনে শর্ত, resume-এর প্রমাণ আর কী পাওয়া যায়নি, তিনটাই দেখাবে।

**যেভাবে তুলনা করবেন**

| পদ্ধতি | কেন |
|---|---|
| A. এখনকার হুবহু শব্দ মেলানো | শুরুর মাপ (baseline) |
| B. TF-IDF | পুরোনো প্রচলিত পদ্ধতি |
| C. Sentence Transformer, যেমন আছে | নতুন পদ্ধতি |
| D. C + নিজেদের গুরুত্ব ও নিয়ম | **আপনাদের নিজস্ব অবদান** |

**যা মাপবেন**

| মাপ | মানে |
|---|---|
| Precision@5 | প্রথম ৫টা চাকরির কয়টা সত্যিই মানানসই |
| Draft accuracy | খসড়ার কয়টা উত্তর সঠিক |
| Time saved | একই ফর্ম সাহায্যসহ ও সাহায্য ছাড়া কত সময় |
| Response time | ফল আসতে কত সেকেন্ড |
| Unapproved submissions | অনুমতি ছাড়া জমা, লক্ষ্য **শূন্য** |

শুরুতে ১০–১৫টা নমুনা resume আর ১০০–১৫০টা চাকরি নিন। দুজন আলাদাভাবে মানানসই কি না চিহ্নিত করবেন, না মিললে তৃতীয়জন ঠিক করবেন। আসল মানুষের resume নিলে লিখিত অনুমতি নিন আর নাম, ফোন, ইমেইল মুছে দিন।

ফলাফল আসার আগে "90% accuracy"-র মতো কোনো সংখ্যা বলবেন না।

## ৭. ছয়টা প্রেজেন্টেশনের পরিকল্পনা

বিভাগ এখনো তারিখ দেয়নি। তাই নিচে সপ্তাহ ধরা আছে, প্রতি সেমিস্টার প্রায় ১৬ সপ্তাহ হিসাবে। তারিখ পেলে মিলিয়ে নেবেন।

### Semester 6: Job Matcher

| সময় | কাজ | কী দেখাবেন |
|---|---|---|
| সপ্তাহ ১–২ | টিম, নাম, স্লাইড | **Presentation 1: Project Approval** |
| সপ্তাহ ৩–৫ | গবেষণা, ডেটা জোগাড়, architecture | ডেটা ও নকশা |
| সপ্তাহ ৬–৮ | তথ্য আলাদা করা, পদ্ধতি A ও B চালু | **Presentation 2: Mid-Term**, প্রথম ফলাফল |
| সপ্তাহ ৯–১৩ | পদ্ধতি C ও D, প্রমাণসহ স্ক্রিন, অ্যাপে যোগ | Matcher চালু |
| সপ্তাহ ১৪–১৬ | চারটা পদ্ধতির তুলনা, রিপোর্ট | **Presentation 3: End-Term** ও Future Work Plan |

### Semester 7: Form Assistant

| সময় | কাজ | কী দেখাবেন |
|---|---|---|
| সপ্তাহ ১–২ | Semester 6-এর মন্তব্য ঠিক করা, extension-এর নকশা | **Presentation 1** |
| সপ্তাহ ৩–৮ | ফর্ম পড়া, খসড়া, অজানা উত্তর চিহ্নিত করা | **Presentation 2: Mid-Term** |
| সপ্তাহ ৯–১২ | অনুমতির ধাপ, matcher-এর সঙ্গে যোগ, নিরাপত্তা পরীক্ষা | পুরো কাজ একসঙ্গে |
| সপ্তাহ ১৩–১৬ | ব্যবহারকারীর পরীক্ষা, ফলাফল, চূড়ান্ত রিপোর্ট | **Presentation 3: Final Demo** |

Semester 6 শেষে **Future Work Plan** বাধ্যতামূলক। ফরম্যাট বিভাগ আলাদা করে দেবে। তাতে থাকবে: শেষ হওয়া কাজ, চালু মডিউল, বাকি কাজ ও সীমাবদ্ধতা, নতুন ফিচার, কারিগরি উন্নতি, আশা করা ফল আর সময়সূচি।

## ৮. টিমের কাজ ভাগ

| সদস্য | নিজের মডিউল | প্রমাণ |
|---|---|---|
| আপনি | Architecture, MCP, backend, সব জোড়া লাগানো | API ও MCP commit |
| সদস্য ২ | Matcher: তথ্য আলাদা করা, ranking | Python service, পদ্ধতির তুলনা |
| সদস্য ৩ | Chrome extension, ফর্মের খসড়া | Extension-এর কোড ও নমুনা ফর্ম |
| সদস্য ৪ | Matcher-এর স্ক্রিন, ডেটা চিহ্নিত করা, পরীক্ষা | UI, ডেটাসেট, ফলাফলের রিপোর্ট |

- এখন পর্যন্ত কোড মূলত আপনার। তাই নতুন মডিউলগুলো অন্যদের হাতে দিন।
- প্রত্যেকে নিজের branch ও Pull Request দিয়ে কাজ করবেন।
- শিক্ষক যেকোনো একজনকে প্রশ্ন করতে পারেন। তাই সবাইকে পুরো প্রজেক্ট বুঝতে হবে।
- টিম ৩ জনের হলে সদস্য ৪-এর কাজ বাকিদের মধ্যে ভাগ করুন, কোনো মডিউল বাদ দেবেন না।

## ৯. আপনার approval স্লাইডে কী যোগ করবেন

`presentation/ppt/LetMeApply-AI-Approval.pptx`-এ ১০টা স্লাইড আছে। কলেজের চাওয়া ১০টা বিষয়ের সঙ্গে মিলিয়ে:

| কলেজ যা চায় | আছে? |
|---|---|
| Project Title | আছে, নতুন নাম দিলে বদলান (স্লাইড ১) |
| Problem Statement | আছে (স্লাইড ২) |
| Introduction and Background | আংশিক (স্লাইড ৩, ৪) |
| **Project Objectives** | **আলাদা স্লাইড নেই** |
| Proposed Solution | আছে (স্লাইড ৫, ৬) |
| **Novelty and Uniqueness** | **আলাদা স্লাইড নেই** |
| Technologies and Tools | আছে (স্লাইড ৭) |
| Hardware and Software Requirements | আছে (স্লাইড ৭) |
| Expected Outcomes | আংশিক, "Expected outcomes" কথাটা লিখুন (স্লাইড ৯, ১০) |
| Implementation Plan | আছে (স্লাইড ৮) |

প্রথম স্লাইডে টিমের সবার নাম ও enrollment number-ও দিন।

### নতুন স্লাইড: Project Objectives

> 1. Extract skills and requirements from resumes and job descriptions.
> 2. Rank jobs by meaning, not only by matching words.
> 3. Show the resume evidence and the missing skills behind every match.
> 4. Draft application answers from the saved profile and leave unknown answers blank.
> 5. Submit nothing without the applicant's approval.
> 6. Measure ranking quality, draft accuracy and time saved.

### নতুন স্লাইড: What exists and what is new

> **Existing prototype (Version 1.0):** accounts, application tracker, duplicate warning, exact-word skill match, 15 MCP tools.
>
> **New work, Semester 6:** a semantic matcher that explains each result, tested against the current exact-word match.
>
> **New work, Semester 7:** a Chrome extension that drafts forms and waits for approval.

### নতুন স্লাইড: Novelty

> Job trackers such as Teal, Huntr and Simplify already offer tracking, and some offer match scores or autofill. We do not claim to be the first to do these.
>
> Our contribution is the combination:
>
> - Every match is backed by a line from the resume.
> - Different AI assistants can use the same record through an open protocol, with the user's permission.
> - Unknown answers stay blank, and nothing is sent without approval.
> - We publish how well it works against simpler methods.

"World's first" বা "no one has done this" বলবেন না। Teal-এ match score আর Simplify ও Huntr-এ autofill আছে বলে তুলনামূলক লেখাগুলোতে পাওয়া গেছে। স্লাইডে দেওয়ার আগে ওদের নিজের সাইটে মিলিয়ে নিন।

## ১০. যেসব প্রশ্ন আসতে পারে

**You have already built this. What will you do for a year?**
> The tracker is our starting point. This year we will build two new modules: a semantic job matcher and a form assistant. We will also measure both against simpler methods.

**Where is your own AI?**
> We use a pre-trained language model to compare meaning. Our own work is the extraction, the scoring rules, the evidence view, the labelled test set and the comparison of four methods.

**Why not just ask ChatGPT for a score?**
> A chat answer can change between runs and is hard to verify. Our score is repeatable, shows its evidence and can be tested on a fixed dataset.

**What is MCP?**
> Model Context Protocol is an open standard that lets an AI assistant call tools in another application. The user decides whether the assistant can read or write.

**What if the AI fills in a wrong answer?**
> Drafts come from the saved profile. Unknown fields stay blank, and the applicant reviews everything before sending.

**How is resume data protected?**
> Storage is private, access uses OAuth permissions, and the user can revoke a connection. Test data will be anonymised. Self-service export and account deletion are still pending.

**Did you use AI tools to write code?**
> সত্যি উত্তর দিন: কোথায় ব্যবহার করেছেন আর কীভাবে যাচাই করেছেন। তাই জমা দেওয়ার আগে প্রতিটা ফাইল কী করে, নিজে বুঝে নিন।

## ১১. আগের কাজ স্বীকার করার লেখা

রিপোর্টে আর approval-এর সময় ব্যবহার করুন:

> LetMeApply AI Version 1.0 was developed by Shuvo Das before this project began. It provides the tracker, user accounts and MCP connection used as our starting point. The semantic matcher, form assistant and evaluation described in this proposal are new work for Semester 6 and Semester 7. Open-source libraries, pre-trained models, datasets and AI coding tools will be listed in the references.

প্রেজেন্টেশনের আগেই Project Coordinator-কে লিখিতভাবে জানান যে Version 1.0 আগে তৈরি। পরে জানাজানি হওয়ার চেয়ে আগে বলা অনেক নিরাপদ।

শুরুর অবস্থা চিহ্নিত রাখতে GitHub-এ **v1.0.0 release** দিন। তাহলে এর পরের সব কাজ যে নতুন, তা প্রমাণ করা সহজ হবে।

## ১২. শুরু থেকেই যা জমিয়ে রাখবেন

- [ ] প্রত্যেকের নিজের GitHub অ্যাকাউন্ট থেকে নিয়মিত commit, পরিষ্কার বার্তাসহ
- [ ] গাইডের সঙ্গে প্রতিটা মিটিংয়ের geotag ছবি
- [ ] মিটিং নোট: তারিখ, কী কথা হলো, পরের কাজ
- [ ] প্রতি সপ্তাহে কে কী করলেন, তার ছোট তালিকা
- [ ] পরীক্ষার ডেটা ও ফলাফল, খারাপ ফলও
- [ ] ব্যবহার করা পেপার, লাইব্রেরি, model ও ডেটাসেটের তালিকা

Repo সবার জন্য খোলা। মিটিংয়ের ছবি, enrollment number আর আসল resume সেখানে দেবেন না, আলাদা private ফোল্ডারে রাখুন।

## ১৩. এখন কী করবেন

1. টিমের সদস্য ঠিক করুন, আর কে কোন মডিউল নেবেন লিখে নিন।
2. প্রজেক্টের নাম সবাই মিলে চূড়ান্ত করুন।
3. Coordinator-কে জিজ্ঞেস করুন: আগের Version 1.0 থেকে এগোনো যাবে কি না, আর registration-এর ফরম্যাট কী।
4. স্লাইডে Objectives, What is new আর Novelty যোগ করুন।
5. GitHub-এ v1.0.0 release দিন।
6. ১০ নম্বর অংশের প্রশ্নগুলো টিমের সবাই মুখে বলে অনুশীলন করুন।

## সূত্র

- কলেজের নিয়ম: `01-college-guidelines.pdf`
- AI-এর লেখা আগের পর্যালোচনা: `03-ai-review-notes.md`। সেটা শুধু README পড়ে লেখা, কোড দেখেনি। কোথাও না মিললে এই গাইড ধরুন।
- Matcher-এর জন্য পড়ুন: [Fine-tuned Siamese Sentence-BERT for Matching Jobs](https://ceur-ws.org/Vol-2967/paper_8.pdf) আর [Machine Learning Techniques for Matching](https://www.diva-portal.org/smash/get/diva2:2002486/FULLTEXT02.pdf) (Sentence Transformers ও TF-IDF-এর তুলনা, Precision@K)
- Tracker-এর তুলনা: [Teal vs Huntr](https://www.clickroles.com/blog/job-application-tracker-comparison), [Teal alternatives](https://futurole.com/blog/teal-alternatives)
