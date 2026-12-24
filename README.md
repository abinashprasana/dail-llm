<div align="center">

<img src="docs/images/logo.svg" width="84" alt="Dáil LLM logo: a D formed by the chamber seen from above">

# Dáil LLM

**Explore Irish parliamentary language through original debates, a character model, and separate research experiments.**

[![Python 3.12+](https://img.shields.io/badge/Python-3.12%2B-1C3773?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![PyTorch](https://img.shields.io/badge/Model-PyTorch-1C3773?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org/)
[![Vercel](https://img.shields.io/badge/Site-Vercel-111827?style=for-the-badge&logo=vercel&logoColor=white)](https://dail-llm.vercel.app/)
[![Q&A status](https://img.shields.io/badge/Public%20Q%26A-Release%20gated-8A5F14?style=for-the-badge)](#public-qa-status)
<br/>
[![LangChain retrieval](https://img.shields.io/badge/LangChain-Retrieval-1C3773?style=for-the-badge&logo=langchain&logoColor=white)](#qa-tooling)
[![LangGraph flow](https://img.shields.io/badge/LangGraph-Q%26A%20flow-1C3773?style=for-the-badge&logo=langgraph&logoColor=white)](#qa-tooling)
[![Langfuse tracing][badge-langfuse]](#qa-tooling)

[**Open the site ↗**](https://dail-llm.vercel.app/) · [**Watch the demo**](#demo-video) · [**Run locally**](#run-the-application) · [**See results**](#results) · [**Limitations**](#limitations)

</div>

---

## 📖 What this project is

I built Dáil LLM to understand how transformers actually work. The first version was a character-level model, written from scratch in PyTorch and trained on real speeches from Dáil Éireann, the lower house of the Irish parliament.

It has grown since then. You can now search the Official Report and follow any result back to the original debate, and there is a separate research pilot on speech memory and historical change. Each part has its own data, so a result from one says nothing about the others.

| At a glance | |
| --- | --- |
| **In one line** | A small character model, a debate search that always shows its sources, and a research pilot. |
| **The problem** | A model can write convincing Dáil-style text and still tell you nothing about what was said. Questions about the record need sources, and sometimes the right answer is "not enough evidence". |
| **The approach** | The character model is never used as a source of facts. Questions go to a search over the real debates, which either cites passages or refuses. |
| **Why I built it** | Calling a pretrained model teaches you very little about how one works. I wanted to write every part myself: the tokenizer, attention, the training loop and the evaluation. |
| **What is built** | Three surfaces (below), served by one FastAPI app and a React site. |
| **Status** | Model Lab and Research are live. Public debate search is release gated and currently switched off (see [Limitations](#limitations)). |

<a id="demo-video"></a>

## 🎬 Demo video

<div align="center">

[<img src="docs/images/demo-poster.webp" width="760" alt="Play the Dáil LLM demo video">](https://dail-llm.vercel.app/demo/dail-llm-demo.mp4)

[**▶️ Watch the demo**](https://dail-llm.vercel.app/demo/dail-llm-demo.mp4) · 3 min 26 s · subtitled ([subtitle file](docs/dail-llm-demo.srt))

</div>

I recorded the debate search on my own machine with the full index, because it is not open on the public site yet. The paintings and film in the interface are AI-generated illustrations.

## 🧭 Three ways to explore

| Route | What it shows | Evidence |
| --- | --- | --- |
| [**Ask the debates**](https://dail-llm.vercel.app/ask) (`/ask`) | Retrieves speaker passages from the Oireachtas Official Report and links to the original debate | A local index of Dáil debate XML from 2014 onward; availability and coverage come from the connected API |
| [**Model Lab**](https://dail-llm.vercel.app/lab) (`/lab`) | Continues a prompt one character at a time and displays attention and evaluation results | A 3.27 million parameter model trained on 9,080 speeches dated 15 February–25 April 1950 |
| [**Research**](https://dail-llm.vercel.app/research) (`/research`) | Explores speech memory and historical comparisons | A separate CPU pilot using selected 2008–2011 debates |

The character model was never trained to answer questions. The Research pilot uses a different dataset and checkpoint again.

## 🗃️ Data and provenance

| Source | Used for | Scope |
| --- | --- | --- |
| [Harvard Dataverse archive](https://doi.org/10.7910/DVN/6MZN76) | Model Lab | The archive spans 1919–2013; the served checkpoint uses a selected ten-week period in 1950. |
| [Oireachtas Official Report](https://www.oireachtas.ie/en/debates/) | Ask the debates | The downloader collects Dáil debate XML from 2014 onward. Search coverage depends on the connected index. |
| Selected 2008–2011 debates | Research | A separate CPU pilot, with recorded examples available in the site. |

The [1950 manifest](outputs/dataset_manifest.json) records the selected dates, counts, and source hash. The [current-debate data card](docs/DATA_CARD.md) records one measured local snapshot and its gaps. Parliamentary questions that are published separately are not in the index.

<details>
<summary>See the 1950 corpus and split sizes</summary>

| Detail | Recorded value |
| --- | ---: |
| Clean text | 6,316,064 bytes; 6,295,637 characters |
| Train / validation / test | 5,666,073 / 314,782 / 314,781 characters |
| Minimum speech length | 50 characters |
| Maximum non-ASCII ratio | 40% per speech |

The non-ASCII threshold is **not** a language detector. Earlier debates have more Irish in them, so ten weeks of 1950 cannot stand in for the whole archive.

</details>

**Archive citation:** Alexander Herzog and Slava J. Mikhaylov, *Database of Parliamentary Speeches in Ireland, 1919–2013*, Harvard Dataverse, [DOI 10.7910/DVN/6MZN76](https://doi.org/10.7910/DVN/6MZN76). Newer material comes from the Official Report under its [open-data licence](https://www.oireachtas.ie/en/open-data/license/) (Creative Commons Attribution 4.0).

## 🧠 How the character model works

`DailTransformerLM` is a decoder-only transformer written in PyTorch with no pretrained weights. It reads the text so far, predicts one character, adds it, and goes again.

```mermaid
flowchart TD
    classDef input fill:#1C3773,color:#fff,stroke:#0B1326
    classDef layer fill:#F6EDDB,color:#0B1326,stroke:#8A5F14
    classDef core fill:#2B55A8,color:#fff,stroke:#8A5F14
    classDef output fill:#8A5F14,color:#fff,stroke:#5C3D12

    A["🔤 Input characters"]:::input --> B["Character embeddings<br/>256 dimensions"]:::layer
    A --> C["Learned position embeddings<br/>256 dimensions"]:::layer
    B --> D["Add embeddings"]:::layer
    C --> D
    D --> E
    subgraph E["Transformer block × 4"]
      direction TB
      E1["LayerNorm → causal self-attention<br/>8 heads"]:::core --> E2["Residual connection"]:::core
      E2 --> E3["LayerNorm → feed-forward<br/>256 → 1024 → 256 · GELU"]:::core
      E3 --> E4["Residual connection"]:::core
    end
    E --> F["Final LayerNorm"]:::layer
    F --> G["Project to 98-character vocabulary"]:::output
    G --> H["🔤 Predict next character"]:::output
```

| Setting | Value |
| --- | --- |
| 🪟 Context window | 256 characters |
| 📚 Layers / 👁️ attention heads | 4 / 8 |
| 📐 Embedding / head size | 256 / 32 |
| ⚡ Feed-forward width | 1,024 with GELU |
| 🔡 Vocabulary | 98 characters, built from training text |
| ⚙️ Training | 2,000 steps; AdamW; learning rate 3e-4; batch size 32 |
| 💧 Dropout / 📊 evaluation interval | 0.1 within attention and feed-forward layers / every 200 steps |

The diagram follows the current [model implementation](dail_llm/model/transformer.py). A causal mask stops each position from looking ahead.

<a id="qa-tooling"></a>

## 🔎 How grounded Q&A works

Ask the debates answers only from what it retrieves. Each question is searched against an index of Official Report passages (a local SQLite full-text index, or free-tier Cloudflare D1 shards when connected). If the passages look too weak it tries once more, and if they are still weak it refuses. With no answer model connected, or when the citations do not match the passages, you get the excerpts themselves.

```mermaid
flowchart LR
    Q["Question"] --> R["Retrieve passages"]
    R --> G{"Enough evidence?"}
    G -->|yes| A["Answer with citations<br/>or cited excerpts"]
    G -->|no, first try| T["Retry once"] --> R
    G -->|no, after retry| X["Refuse:<br/>insufficient evidence"]
```

| Tool | Role here |
| --- | --- |
| **LangChain** | Wraps retrieved passages as documents through a retriever interface in the [Q&A flow](dail_llm/qa/answer.py). |
| **LangGraph** | Runs the retrieve, grade, retry, and answer or refuse steps in the [same flow](dail_llm/qa/answer.py). |
| **Langfuse** | Optional tracing. Callbacks and a prompt version are wired in and switch on only when both Langfuse keys are set. |

None of this touches the character model in the Lab.

<a id="results"></a>

## 📊 Results

These are for the 1950 checkpoint on text it never saw in training. They measure how well it guesses the next character, which has nothing to do with whether its sentences are true. The numbers come from the saved [evaluation](outputs/evaluation_results.json) and [dataset manifest](outputs/dataset_manifest.json).

| Metric | Value | What it means |
| --- | ---: | --- |
| 🗣️ Speeches used | **9,080** | From 15 February to 25 April 1950 |
| 🔢 Parameters | **3,271,168** | About 3.27 million |
| 📉 Perplexity | **4.07** | About as uncertain as choosing between 4 equally likely characters; an even guess would score 98 |
| 🔠 Bits per character | **2.024** | An even guess over the 98-character vocabulary needs 6.61 |
| 🎯 Next-character accuracy | **58.67%** | The first choice is right almost three times in five |
| 🧮 Cross-entropy | **1.4030** | The training objective, measured on held-out text |

To check them yourself, run `python -m dail_llm.eval.evaluate`.

| Other study | Observation | How to read it |
| --- | --- | --- |
| Research pilot, earlier split | Witten–Bell five-gram: **1.8572** bits/character; unconditioned decoder: **3.5646** | Lower is better **within this pilot**. Its scores cannot be compared directly with the served checkpoint's 2.024. |
| Speech memory and historical comparison | No clear speech-memory gain; one matched historical pair | The short CPU run and small comparison do not support a broader claim. |

[Pilot methods and limits](docs/pilot-results.md) · [Research reproduction guide](docs/research.md) · [Q&A evaluation record](eval/README.md).

<details>
<summary>🎙️ Generated samples (model output, not parliamentary quotations)</summary>

Generated with the saved checkpoint, seed 42, temperature 0.8, and 200 new characters per prompt. I have not tidied them up. [Raw results and settings](outputs/evaluation_results.json).

**“The Minister for”**
> The Minister for the lay pig. There arrangements who are in principles. I should like to this House did not use of bad and he can sit would be likely to develop that, but who is not raise some similar, goodwill any s

**“In this House”**
> In this House or the parties officer holiday, qualities of people of the Minister is already at the moment the promission, that is necessary. So far a line that the commission power is against the net pursue in th

**“The question before us”**
> The question before used the Dáil to call only be a decisions at the bagance that is impossible to civil servants abte the development of the cost of the words' that least was productly about the Dublin that the Bill the c

**“I wish to raise”**
> I wish to raise that agricultural wages throwners and I hope for it sub-section meet used for that matters are not being relieved, if we were to the complete when the State far a holiday of the land artificattion, o

**“On the matter of”**
> On the matter of this Bill commissioners. I will referred to find performed could have able to give the tribunal year and go in the concerned better the schedwer of a manufacturer. So that is pit at a largely whom a

None of this is grammatical English, and it was never going to be: a character-level model this small doesn't know what a word is. What it did pick up is the register. Minister, House, Dáil, Bill and commissioners all land roughly where a real speech would put them. For 3.27 million parameters trained on 6 MB of text, that's more than I expected going in.

</details>

## 📁 Project map

```text
dail_llm/
├── dail_llm/       Character model, FastAPI, Research, and Q&A code
├── frontend/       React site: Overview, Ask, Lab, Research
├── scripts/        Incremental debate downloader and supporting scripts
├── eval/           Q&A questions, results, and release criteria
├── outputs/        Saved model evaluation and dataset manifest
├── docs/           Methods, data card, audit, and UI specification
├── infra/          Free-tier infrastructure proposal
└── tests/          Python API, data, and retrieval checks
```

Raw downloads, generated indices, and research run directories are ignored by Git. The recorded Research examples are checked in, so that page works without a live research service. [Research interface guide](docs/research-ui.md) · [UI design specification](docs/UI_DESIGN_SPEC.md).

<a id="run-the-application"></a>

## ⚙️ Run the application

You need Python **3.12 or newer** and Node.js with pnpm. The trained checkpoint and the recorded Research examples are in the repository, so you do **not** need the historical archive to try the Lab or Research pages.

```powershell
git clone https://github.com/abinashprasana/dail-llm.git
cd dail-llm
python -m pip install -e ".[research]"
cd frontend
pnpm install --frozen-lockfile
pnpm run build
cd ..
python -m dail_llm.api
```

Open `http://127.0.0.1:8000`. The compiled frontend is served by FastAPI. The Research page uses its recorded examples without a private research backend. For frontend development, run `pnpm run dev` in `frontend/` and use the Vite preview at `http://127.0.0.1:5173`; its `/api` requests proxy to port 8000.

Docker can build and serve the same application with `docker compose up --build`. Optional runtime settings are listed in [`.env.example`](.env.example). The private Research inspection bundle has its own [setup guide](docs/research-ui.md).

<details>
<summary>🔁 Reproduce the 1950 model</summary>

Download `Dail_debates_1919-2013.tab` from the [Harvard Dataverse record](https://doi.org/10.7910/DVN/6MZN76) and place it in `dataverse_files/`. Then run:

```powershell
python train_pipeline.py
```

This extracts the 1950 subset, builds the splits, trains, and evaluates. It skips extraction if `dataverse_files/dail_debates_clean.txt` already exists. Training on a CPU takes a while. To run one step at a time:

```powershell
python -m dail_llm.data.extract_dail       # extract clean text
python -m dail_llm.data.dataset_builder    # split it
python -m dail_llm.model.train             # train
python -m dail_llm.eval.evaluate           # evaluate
python -m dail_llm.model.generate --prompt "The Minister for" --max_new_tokens 300 --temperature 0.8
```

The configuration is in [`dail_llm/config.py`](dail_llm/config.py); the resulting corpus manifest and evaluation are in [`outputs/`](outputs/).

</details>

<details>
<summary>🔎 Build the current-debate index</summary>

Install the Q&A dependencies, download Official Report XML, and build the local search index:

```powershell
python -m pip install -e ".[qa]"
python -m scripts.download_debates --start 2014-01-01
python -m dail_llm.qa.index
```

The downloader saves XML and a SHA-256 manifest under ignored `data/oireachtas/`; reruns reuse unchanged records. Use `--refresh` with a bounded date range to check for revised XML. The SQLite FTS index is `data/oireachtas/passages.sqlite`. Start the API again and `/ask` will report the coverage of that connected index. The [data card](docs/DATA_CARD.md) records one measured local snapshot, its gaps, and the source-link rules.

</details>

### 🔌 API and checks

FastAPI serves the built React site at `/`. The interactive endpoint list is at `/api/docs` when the server is running.

| Endpoint | Purpose |
| --- | --- |
| `GET /api/v1/health`, `GET /api/v1/model` | Service health and model metadata |
| `POST /api/v1/generate`, `POST /api/v1/attention` | Character generation and attention weights |
| `POST /api/v1/predict` | The most likely next characters and their probabilities |
| `GET /api/v1/evaluation` | Saved checkpoint evaluation |
| `GET /api/v1/research/capabilities`, `POST /api/v1/research/inspect` | Research availability and optional live inspection |
| `GET /api/v1/qa/capabilities`, `POST /api/v1/qa/ask` | Debate index coverage and grounded Q&A |

Run these checks from the repository root:

```powershell
python -m pip install -e ".[dev,research,qa]"
python -m ruff check dail_llm tests scripts
python -m pytest -q -m "not integration"
cd frontend
pnpm run lint
pnpm run test
pnpm run build
pnpm run test:e2e
```

The browser tests use mocked Q&A responses, so a pass says nothing about public search. [Verification record](docs/ui-verification.md) · [Repository audit](docs/AUDIT.md).

<a id="limitations"></a>

## ⚠️ Limitations

**Model Lab (the character model)**

- Its output can be incoherent or plain wrong. Nothing in the evaluation checks for truth.
- It learned from ten weeks of 1950 and sees 256 characters at a time, so it does not represent the 1919–2013 archive or modern debate.
- The non-ASCII filter only roughly separates English from Irish.
- The five saved samples contain no repeated word trigrams. Five samples is too few to say it never loops.

<a id="public-qa-status"></a>

**Ask the debates**

- Public search is release gated. At the last check, the live site's Q&A API reported no debate index (`available: false`), so the Ask page disables search. A local index enables it on a local deployment.
- Before it opens, the citations need review, the evaluation questions need an independent check, and the index has to fit a free hosting tier. The 52 source-derived evaluation candidates and 150 realistic questions are unreviewed, and the Cloudflare D1 pilot holds only 30 passages. See the [evaluation record](eval/README.md) and [infrastructure notes](infra/README.md).
- Retrieved passages show what speakers said, not whether it was true.
- Coverage depends on the connected index: Official Report debates from 2014 onward, without separately published parliamentary questions.

**Research**

- The pilot is a short CPU run on selected 2008–2011 debates with one training seed. It shows no clear speech-memory gain, finds only one matched historical pair, and its five-gram baseline beats the briefly trained decoders. [Pilot results](docs/pilot-results.md).

**Not done yet**

- No Langfuse cloud trace or LangSmith experiment has been recorded. Both need credentials, and LangSmith also needs a human-reviewed question set.
- The Terraform description of free-tier Cloudflare D1 shards has been planned offline but never applied.

---

## 👤 Author

**Abinash Prasana Selvanathan**

*If you found this useful, feel free to ⭐ star the repo.*

<!-- shields.io has no Langfuse icon, so the badge embeds the official one from the langfuse/langfuse repository (web/public/icon.svg). -->
[badge-langfuse]: https://img.shields.io/badge/Langfuse-Wired-8A5F14?style=for-the-badge&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjQ4IDQ4IDQxNiA0MTYiPjxwYXRoIGQ9Ik0yNTUgMzAyTDI4NSAzMjdDMjg1IDMyNyAzMDkgMzA5IDMyNiAzMDdDMzQ0IDMwNCAzNjMgMzE0IDM4MSAzMjZDNDA4IDM0NCA0MzAgMzY3IDQzMCAzNjdMNDU3IDM0MUM0NTcgMzQxIDM4NCAyNjIgMzI2IDI2OUMyODggMjc0IDI1NSAzMDIgMjU1IDMwMlpNMjU2IDIwOUwyODUgMTg1QzI4NSAxODUgMzA5IDIwMiAzMjYgMjA1QzM0NCAyMDcgMzYzIDE5NyAzODEgMTg1QzQwOCAxNjcgNDMwIDE0NCA0MzAgMTQ0TDQ1NyAxNzBDNDU3IDE3MCAzODQgMjQ5IDMyNiAyNDJDMjg4IDIzOCAyNTYgMjA5IDI1NiAyMDlaTTE4NiAxMzBDMjI0IDEzMCAyNTUgMTYyIDI1NSAxNjJDMjU1IDE2MiAyNDYgMTY5IDI0MSAxNzRDMjM1IDE3OSAyMjUgMTg2IDIyNSAxODZDMjI1IDE4NiAyMDkgMTY5IDE4NiAxNjlDMTc3IDE2OSAxNjUgMTc0IDE1MiAxODVDMTQyIDE5NCAxMzIgMjA0IDEyNSAyMTdDMTE5IDIyOSAxMTYgMjQyIDExNiAyNTZDMTE1IDI3MyAxMjIgMjkyIDEzMiAzMDZDMTM5IDMxNiAxNDcgMzIzIDE1NSAzMzBDMTY2IDMzOCAxNzggMzQ0IDE4NiAzNDRDMTk1IDM0NCAyMDMgMzQxIDIwOSAzMzhDMjE5IDMzMiAyMjYgMzI2IDIyNiAzMjZMMjU2IDM1MEMyNTYgMzUwIDI0NCAzNjIgMjI3IDM3MUMyMTcgMzc3IDIwMyAzODIgMTg2IDM4MkMxNzAgMzgyIDE1MCAzNzMgMTMyIDM1OUMxMjEgMzUwIDEwOSAzNDAgMTAwIDMyN0M4NiAzMDYgNzggMjgxIDc4IDI1NkM3OCAyMzAgODcgMjA1IDEwMSAxODRDMTI0IDE1NCAxNTggMTMwIDE4NiAxMzBaIiBmaWxsPSIjRkY1RDVGIi8%2BPHBhdGggZD0iTTgwIDE1MUw1NSAxNzlDNTUgMTc5IDEyNSAyNDQgMTgwIDI0NEMyMDUgMjQ0IDIzOSAyMjQgMjY5IDE5OUMyODYgMTg0IDMwNSAxNjggMzI0IDE2OEMzMzcgMTY4IDM1NCAxNzUgMzcwIDE5MkMzNzAgMTkyIDM4MCAxODYgMzg2IDE4MkMzOTIgMTc4IDQwMCAxNzEgNDAwIDE3MUMzNzcgMTQ3IDM0NCAxMjkgMzI0IDEzMUMyOTIgMTMxIDI2OSAxNTEgMjQxIDE3NEMyMTIgMTk3IDIwMCAyMDYgMTgwIDIwNkMxNDUgMjA2IDgwIDE1MSA4MCAxNTFaTTgwIDM2MUw1NSAzMzNDNTUgMzMzIDEyNSAyNjggMTgwIDI2OEMyMDUgMjY4IDIzOSAyODggMjY5IDMxM0MyODYgMzI4IDMwNSAzNDQgMzI0IDM0NEMzMzcgMzQ0IDM1NCAzMzcgMzcwIDMxOUMzNzAgMzE5IDM3OSAzMjUgMzg1IDMyOUMzOTEgMzMzIDQwMCAzNDAgNDAwIDM0MEMzNzcgMzY1IDM0NCAzODMgMzI0IDM4MUMyOTIgMzgxIDI3MyAzNjQgMjQ1IDM0MUMyMTYgMzE4IDIwMCAzMDYgMTgwIDMwNkMxNDUgMzA2IDgwIDM2MSA4MCAzNjFaTTQwNiAyMTNDNDAwIDIxOCAzODkgMjI0IDM4OSAyMjRDMzg5IDIyNCAzOTUgMjM3IDM5NSAyNTVDMzk1IDI3MiAzOTAgMjg3IDM5MCAyODdDMzkwIDI4NyAzOTkgMjkzIDQwNSAyOTdDNDEyIDMwMiA0MjEgMzA5IDQyMSAzMDlDNDIxIDMwOSA0MzMgMjg1IDQzMyAyNTVDNDMzIDIyNSA0MjEgMjAyIDQyMSAyMDJDNDIxIDIwMiA0MTIgMjA5IDQwNiAyMTNaIiBmaWxsPSIjNEU5Q0ZGIi8%2BPC9zdmc%2B
