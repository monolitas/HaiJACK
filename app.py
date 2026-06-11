import streamlit as st
from langchain_ollama import ChatOllama
from langchain_core.tools import tool
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
import subprocess
import os

# Page configuration
st.set_page_config(
    page_title="Local AI Agent",
    page_icon="🤖",
    layout="wide"
)

st.title("🤖 Local AI Agent with Terminal Access")
st.markdown("""
This agent runs **locally** using Ollama. It can execute terminal commands with your supervision.
- ✅ No API keys required
- ✅ Runs completely offline
- ✅ You approve every command before execution
""")

# Initialize session state
if "messages" not in st.session_state:
    st.session_state.messages = []
if "pending_command" not in st.session_state:
    st.session_state.pending_command = None

# Sidebar for model selection and settings
with st.sidebar:
    st.header("⚙️ Settings")
    model_name = st.text_input("Model Name", value="llama3")
    st.info("Make sure to run: `ollama pull llama3` first")
    
    st.divider()
    st.subheader("📋 Command History")
    if "command_history" not in st.session_state:
        st.session_state.command_history = []
    for cmd in st.session_state.command_history[-5:]:
        st.code(cmd, language="bash")
    
    st.divider()
    if st.button("🗑️ Clear Chat"):
        st.session_state.messages = []
        st.session_state.command_history = []
        st.rerun()

# Define the shell tool
@tool
def run_shell_command(command: str) -> str:
    """Execute a shell command on the local system. 
    Only use this when explicitly requested by the user.
    The command will be presented for approval before execution."""
    # This function is called only after user approval
    try:
        result = subprocess.run(
            command,
            shell=True,
            capture_output=True,
            text=True,
            timeout=30,
            cwd=os.getcwd()
        )
        output = result.stdout
        if result.stderr:
            output += f"\nErrors:\n{result.stderr}"
        return f"Command executed successfully.\nOutput:\n{output}"
    except subprocess.TimeoutExpired:
        return "Command timed out after 30 seconds."
    except Exception as e:
        return f"Error executing command: {str(e)}"

# Tool list for the agent
tools = [run_shell_command]

# Initialize the LLM
try:
    llm = ChatOllama(
        model=model_name,
        temperature=0.7,
    )
    llm_with_tools = llm.bind_tools(tools)
except Exception as e:
    st.error(f"Failed to connect to Ollama. Make sure it's running and the model '{model_name}' is installed.\n\nError: {e}")
    st.stop()

# Display chat messages
for message in st.session_state.messages:
    if isinstance(message, HumanMessage):
        with st.chat_message("user"):
            st.write(message.content)
    elif isinstance(message, AIMessage):
        with st.chat_message("assistant"):
            if hasattr(message, 'tool_calls') and message.tool_calls:
                for tool_call in message.tool_calls:
                    st.warning(f"🔧 **Tool Request**: `{tool_call['args'].get('command', 'N/A')}`")
            st.write(message.content)

# Handle pending command approval
if st.session_state.pending_command:
    with st.chat_message("assistant"):
        st.warning(f"⚠️ **Command Pending Approval**:\n```bash\n{st.session_state.pending_command}\n```")
        
        col1, col2 = st.columns(2)
        with col1:
            if st.button("✅ Execute", key="execute_cmd"):
                # Execute the command
                result = run_shell_command.invoke(st.session_state.pending_command)
                
                # Add messages to history
                st.session_state.messages.append(AIMessage(content=f"I'll execute: `{st.session_state.pending_command}`"))
                st.session_state.messages.append(HumanMessage(content=f"Command result: {result}"))
                st.session_state.command_history.append(st.session_state.pending_command)
                st.session_state.pending_command = None
                st.rerun()
        
        with col2:
            if st.button("❌ Cancel", key="cancel_cmd"):
                st.session_state.messages.append(AIMessage(content="Command cancelled by user."))
                st.session_state.pending_command = None
                st.rerun()

# Chat input
if prompt := st.chat_input("Ask the AI to help with tasks or run commands..."):
    # Add user message
    st.session_state.messages.append(HumanMessage(content=prompt))
    
    with st.chat_message("user"):
        st.write(prompt)
    
    # Get AI response
    with st.chat_message("assistant"):
        with st.spinner("Thinking..."):
            try:
                response = llm_with_tools.invoke(st.session_state.messages)
                
                # Check if the AI wants to use a tool
                if hasattr(response, 'tool_calls') and response.tool_calls:
                    for tool_call in response.tool_calls:
                        if tool_call['name'] == 'run_shell_command':
                            command = tool_call['args'].get('command', '')
                            st.session_state.pending_command = command
                            st.warning(f"🔧 **AI wants to run**:\n```bash\n{command}\n```")
                            st.info("⬆️ Approve or cancel the command above.")
                
                st.write(response.content)
                st.session_state.messages.append(response)
                
            except Exception as e:
                st.error(f"Error: {e}")
                st.session_state.messages.append(AIMessage(content=f"Error: {str(e)}"))
