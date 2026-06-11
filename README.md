# Local AI Agent with Terminal Access

This project sets up a local LLM agent that can interact with your terminal commands through a web interface, running entirely offline.

## Architecture

1. **Local LLM**: Runs via Ollama (no API keys needed)
2. **Agent Framework**: LangChain for tool calling and reasoning
3. **Web Interface**: Streamlit for the chat UI
4. **Tool Execution**: Safe shell command execution with supervision

## Prerequisites

- Python 3.8+
- Ollama installed locally
- A local model (e.g., llama3, mistral)

## Setup Instructions

### 1. Install Ollama and Pull a Model

```bash
# Install Ollama (Linux/Mac)
curl -fsSL https://ollama.com/install.sh | sh

# Pull a model
ollama pull llama3
```

### 2. Install Python Dependencies

```bash
pip install langchain langchain-ollama streamlit
```

### 3. Run the Application

```bash
streamlit run app.py
```

## How It Works

- The web interface sends your messages to the local LLM
- The LLM can request to run terminal commands via tool calling
- Your supervision is required before any command executes
- Results are returned to the LLM for continued conversation

## Security Note

Only run this on trusted local machines. The agent can execute any command you approve.