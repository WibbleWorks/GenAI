// Generative AI & Machine Learning Course - Practical Examples & Interactive Sessions
// ================================================================================
// Hands-on AI/ML library/framework exploration with local and cloud environments

// Check if COURSE_DATA exists
if (typeof COURSE_DATA === 'undefined') {
    console.error('ERROR: COURSE_DATA not loaded. Please load course-data.js first.');
} else {

    // =========================================================================
    // UTILITY: Create code block with copy + open-in-Colab buttons
    // =========================================================================
    let __codeBlockCounter = 0;
    function createCodeBlock(code, language = 'python', caption = '') {
        const id = 'cb-' + (++__codeBlockCounter);
        const escaped = code.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return `
            <div class="code-example" style="margin: 1rem 0; border-left: 4px solid var(--ai-purple);" data-code-id="${id}">
                ${caption ? `<div class="code-caption" style="background: var(--surface-light); padding: 0.5rem; border-radius: 4px 4px 0 0; font-size: 0.875rem; color: var(--text-muted); display: flex; justify-content: space-between; align-items: center;">
                    <span>${caption}</span>
                    <span style="display: flex; gap: 0.25rem;">
                        <button class="btn-small" onclick="aiLabCopy('${id}')" aria-label="Copy code" style="padding: 0.15rem 0.4rem; font-size: 0.75rem; background: var(--surface-color); color: var(--text-secondary); border: 1px solid var(--border-color); border-radius: 4px; cursor: pointer;">📋 Copy</button>
                        <button class="btn-small" onclick="aiLabOpenInColab('${id}')" aria-label="Open in Colab" style="padding: 0.15rem 0.4rem; font-size: 0.75rem; background: var(--ai-orange); color: var(--text-inverse); border: none; border-radius: 4px; cursor: pointer;">☁️ Open in Colab</button>
                    </span>
                </div>` : `<div style="display: flex; justify-content: flex-end; padding: 0.25rem 0.5rem; background: var(--surface-light); border-radius: 4px 4px 0 0; border-left: 4px solid var(--ai-purple);">
                    <span style="display: flex; gap: 0.25rem;">
                        <button class="btn-small" onclick="aiLabCopy('${id}')" aria-label="Copy code" style="padding: 0.15rem 0.4rem; font-size: 0.75rem; background: var(--surface-color); color: var(--text-secondary); border: 1px solid var(--border-color); border-radius: 4px; cursor: pointer;">📋 Copy</button>
                        <button class="btn-small" onclick="aiLabOpenInColab('${id}')" aria-label="Open in Colab" style="padding: 0.15rem 0.4rem; font-size: 0.75rem; background: var(--ai-orange); color: var(--text-inverse); border: none; border-radius: 4px; cursor: pointer;">☁️ Open in Colab</button>
                    </span>
                </div>`}
                <pre style="margin: 0; padding: 1rem; background: var(--code-bg); border-radius: 0 4px 4px 0; overflow-x: auto; font-size: 0.875rem;" tabindex="0" role="region" aria-label="Code block"><code class="language-${language}">${escaped}</code></pre>
                <div id="${id}" class="code-source" style="display:none;">${escaped}</div>
            </div>
        `;
    }

    // Global helpers used by the inline onclick handlers on code blocks.
    // These must be plain functions on window, not closures underscored.
    function __aiLabGetCode(id) {
        const el = document.getElementById(id);
        if (!el) return '';
        // textContent is already HTML-unescaped by the browser
        return el.textContent;
    }
    async function aiLabCopy(id) {
        const code = __aiLabGetCode(id);
        if (!code) return;
        try {
            await navigator.clipboard.writeText(code);
            // Brief visual feedback
            const btn = Array.from(document.querySelectorAll(`[data-code-id="${id}"] button[onclick*="aiLabCopy"]`)).pop();
            if (btn) { const txt = btn.textContent; btn.textContent = '✓ Copied'; setTimeout(() => { btn.textContent = txt; }, 1500); }
        } catch (e) {
            console.warn('Clipboard write failed; user will need to copy manually', e);
        }
    }
    async function aiLabOpenInColab(id) {
        const code = __aiLabGetCode(id);
        if (!code) return;
        // Copy to clipboard so the user can paste into Colab, then open Colab.
        try { await navigator.clipboard.writeText(code); } catch (e) { /* ignore */ }
        window.open('https://colab.research.google.com/#create=true', '_blank', 'noopener');
        // Show a brief hint
        const btn = Array.from(document.querySelectorAll(`[data-code-id="${id}"] button[onclick*="aiLabOpenInColab"]`)).pop();
        if (btn) { const txt = btn.textContent; btn.textContent = '✓ Code copied - paste in Colab'; setTimeout(() => { btn.textContent = txt; }, 2500); }
    }
    window.aiLabCopy = aiLabCopy;
    window.aiLabOpenInColab = aiLabOpenInColab;
    
    // =========================================================================
    // AI/ML LIBRARY SETUP GUIDES
    // =========================================================================
    const LIBRARY_GUIDES = {
        scikit_learn: {
            name: 'scikit-learn',
            description: 'Classic ML library for Python',
            // Last verified: 2026-12
            installation: 'pip install "scikit-learn>=1.5" "pandas>=2.2" "matplotlib>=3.9"',
            helloWorld: createCodeBlock(`
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score

# Load dataset
iris = load_iris()
X, y = iris.data, iris.target

# Split data
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# Train model
model = RandomForestClassifier(random_state=42)
model.fit(X_train, y_train)

# Predict
predictions = model.predict(X_test)
print(f"Accuracy: {accuracy_score(y_test, predictions):.2f}")
            `, 'python', 'scikit-learn: Iris Classification')
        },
        tensorflow: {
            name: 'TensorFlow',
            description: 'Deep learning framework by Google',
            // Last verified: 2026-12
            installation: 'pip install tensorflow>=2.16',
            helloWorld: createCodeBlock(`
import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Dense

# Create a simple neural network
model = Sequential([
    Dense(128, activation='relu', input_shape=(10,)),
    Dense(64, activation='relu'),
    Dense(1, activation='sigmoid')
])

# Compile
model.compile(optimizer='adam', loss='binary_crossentropy', metrics=['accuracy'])

# Train (with dummy data)
import numpy as np
X_train = np.random.random((100, 10))
y_train = np.random.randint(0, 2, 100)

model.fit(X_train, y_train, epochs=5, batch_size=16)

# Evaluate
loss, accuracy = model.evaluate(X_train, y_train)
print(f"Test accuracy: {accuracy:.2f}")
            `, 'python', 'TensorFlow: Simple Neural Network')
        },
        pytorch: {
            name: 'PyTorch',
            description: 'Deep learning framework by Meta',
            // Last verified: 2026-12
            installation: 'pip install "torch>=2.4" "torchvision>=0.19"',
            helloWorld: createCodeBlock(`
import torch
import torch.nn as nn
import torch.optim as optim

# Define a neural network
class SimpleNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.fc1 = nn.Linear(10, 128)
        self.fc2 = nn.Linear(128, 64)
        self.fc3 = nn.Linear(64, 1)

    def forward(self, x):
        x = torch.relu(self.fc1(x))
        x = torch.relu(self.fc2(x))
        return torch.sigmoid(self.fc3(x))

# Create model
model = SimpleNN()

# Define loss and optimizer
criterion = nn.BCELoss()
optimizer = optim.Adam(model.parameters(), lr=0.001)

# Train (with dummy data)
X = torch.randn(100, 10)
y = torch.randint(0, 2, (100,)).float().view(-1, 1)

for epoch in range(5):
    optimizer.zero_grad()
    outputs = model(X)
    loss = criterion(outputs, y)
    loss.backward()
    optimizer.step()
    print(f"Epoch {epoch+1}, Loss: {loss.item():.4f}")
            `, 'python', 'PyTorch: Simple Neural Network')
        },
        transformers: {
            name: 'HuggingFace Transformers',
            description: 'State-of-the-art NLP and multimodal models',
            // Last verified: 2026-12
            installation: 'pip install "transformers>=4.51" "datasets>=2.20" "torch>=2.4"',
            helloWorld: createCodeBlock(`
from transformers import pipeline

# Text classification
classifier = pipeline("text-classification", model="distilbert/distilbert-base-uncased-finetuned-sst-2-english")
result = classifier("I love this course!")
print(f"Sentiment: {result[0]['label']}, Confidence: {result[0]['score']:.2f}")

# Text generation (use max_new_tokens, not max_length, on modern transformers)
generator = pipeline("text-generation", model="openai-community/gpt2")
result = generator("The future of AI is", max_new_tokens=50)
print(f"Generated: {result[0]['generated_text']}")

# Question answering
qa = pipeline("question-answering", model="distilbert/distilbert-base-cased-distilled-squad")
result = qa(
    question="What is AI?",
    context="Artificial Intelligence is the simulation of human intelligence by machines."
)
print(f"Answer: {result['answer']}")
            `, 'python', 'HuggingFace: NLP Pipelines')
        },
        langchain: {
            name: 'LangChain',
            description: 'LLM application development framework (1.x API)',
            // Last verified: 2026-12
            installation: 'pip install "langchain>=1.0,<2" "langgraph>=1.0,<2" "langchain-openai>=1.0"',
            helloWorld: createCodeBlock(`
import os
# LangChain 1.x uses langchain_openai and .invoke(); LCEL chains are unchanged
from langchain_openai import ChatOpenAI
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser

# Set up ChatOpenAI (requires OPENAI_API_KEY environment variable)
llm = ChatOpenAI(model=os.environ.get("MODEL_ID", "gpt-4o-mini"), temperature=0.9)

# Create a prompt + chain using LCEL (the modern pipe syntax)
prompt = PromptTemplate.from_template(
    "What is a good name for a company that makes {product}?"
)
chain = prompt | llm | StrOutputParser()

# Run
result = chain.invoke({"product": "AI-powered learning platforms"})
print(f"Company name suggestion: {result}")
            `, 'python', 'LangChain: LCEL Chain (1.x)')
        }
    };
    
    // =========================================================================
    // CLOUD ENVIRONMENT SETUP GUIDES
    // =========================================================================
    const CLOUD_GUIDES = {
        colab: {
            name: 'Google Colab',
            description: 'Free cloud-based Jupyter notebooks',
            setup: `
                <h4>Google Colab Setup</h4>
                <p><strong>Access:</strong> <a href="https://colab.research.google.com" target="_blank">colab.research.google.com</a></p>
                <p><strong>Features:</strong></p>
                <ul>
                    <li>Free GPU/TPU access</li>
                    <li>Pre-installed ML libraries</li>
                    <li>Easy file sharing</li>
                    <li>Cloud storage integration</li>
                </ul>
                <p><strong>Hardware:</strong> Free T4 GPU, paid A100/TPU</p>
            `,
            example: createCodeBlock(`
# Run this in Google Colab
!pip install "transformers>=4.51" "torch>=2.4"

from transformers import pipeline

# Load model
classifier = pipeline("text-classification")

# Use model
result = classifier("I love using Colab!")
print(result)
            `, 'python', 'Colab Example')
        },
        sagemaker: {
            name: 'Amazon SageMaker',
            description: 'AWS machine learning platform',
            setup: `
                <h4>Amazon SageMaker Setup</h4>
                <p><strong>Installation:</strong></p>
                <pre>pip install "sagemaker>=2.220"</pre>
                <p><strong>Configuration:</strong></p>
                <pre>import sagemaker
sagemaker.Session()</pre>
                <p><strong>Features:</strong></p>
                <ul>
                    <li>Managed Jupyter notebooks</li>
                    <li>Built-in ML algorithms</li>
                    <li>Automated model training</li>
                    <li>Scalable deployment</li>
                </ul>
            `,
            example: createCodeBlock(`
import sagemaker
from sagemaker import get_execution_role

# Initialize
sagemaker_session = sagemaker.Session()
role = get_execution_role()

# Create estimator
from sagemaker.sklearn.estimator import SKLearn
estimator = SKLearn(
    entry_script='train.py',
    role=role,
    instance_count=1,
    instance_type='ml.m5.large'
)

# Train
estimator.fit({'train': 's3://bucket/train', 'test': 's3://bucket/test'})
            `, 'python', 'SageMaker Training')
        },
        vertex: {
            name: 'Google Vertex AI',
            description: 'Google Cloud ML platform',
            setup: `
                <h4>Vertex AI Setup</h4>
                <p><strong>Installation:</strong></p>
                <pre>pip install "google-cloud-aiplatform>=1.70"</pre>
                <p><strong>Authentication:</strong></p>
                <pre>gcloud auth application-default login</pre>
                <p><strong>Features:</strong></p>
                <ul>
                    <li>AutoML for custom training</li>
                    <li>Pre-trained API models</li>
                    <li>Vertex AI Workbench</li>
                    <li>Model deployment and prediction</li>
                </ul>
            `,
            example: createCodeBlock(`
from google.cloud import aiplatform

# Initialize
aiplatform.init(project="your-project-id", location="us-central1")

# Create training job
training_input = {"scale_tier": "CUSTOM", "master_machine_type": "n1-standard-4"}
job = aiplatform.CustomTrainingJob(
    display_name="my-training-job",
    script_path="train.py",
    container_uri="gcr.io/cloud-aiplatform/training/pytorch-gpu.1-9"
)

job.run(training_input)
            `, 'python', 'Vertex AI Training')
        },
        azure_ml: {
            name: 'Azure Machine Learning',
            description: 'Microsoft cloud ML platform',
            setup: `
                <h4>Azure ML Setup</h4>
                <p><strong>Installation:</strong></p>
                <pre>pip install "azure-ai-ml>=1.13"</pre>
                <p><strong>Configuration:</strong></p>
                <pre>from azureml.core import Workspace
ws = Workspace.from_config()</pre>
                <p><strong>Features:</strong></p>
                <ul>
                    <li>Managed compute resources</li>
                    <li>Automated ML</li>
                    <li>Azure ML Designer (drag-and-drop)</li>
                    <li>MLOps pipelines</li>
                </ul>
            `,
            example: createCodeBlock(`
from azureml.core import Workspace, Experiment, ScriptRunConfig

# Get workspace
ws = Workspace.from_config()

# Create experiment
experiment = Experiment(workspace=ws, name='my-experiment')

# Create run config
config = ScriptRunConfig(
    source_directory='./src',
    script='train.py',
    compute_target='cpu-cluster'
)

# Submit run
experiment.submit(config)
            `, 'python', 'Azure ML Training')
        }
    };
    
    // =========================================================================
    // QUANTUM-AI LIBRARY SETUP GUIDES
    // =========================================================================
    const QUANTUM_LIBRARY_GUIDES = {
        qiskit: {
            name: 'Qiskit',
            description: 'IBM open-source quantum framework for AI/ML integration',
            // Last verified: 2026-12. Qiskit 1.0+ removed `from qiskit import Aer, execute`.
            installation: 'pip install "qiskit>=1.1" "qiskit-aer>=0.14" "qiskit-machine-learning>=0.8"',
            helloWorld: createCodeBlock(`
from qiskit import QuantumCircuit
from qiskit.circuit.library import ZZFeatureMap, RealAmplitudes
from qiskit_aer import Aer  # NOTE: Aer moved to qiskit-aer in Qiskit 1.0
from qiskit_machine_learning.kernels import FidelityQuantumKernel
from qiskit_machine_learning.algorithms import QSVC
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split

# Quantum Machine Learning with Qiskit (1.0+ API)
feature_map = ZZFeatureMap(feature_dimension=2, reps=2)
ansatz = RealAmplitudes(2, reps=1)

# Modern quantum kernel using FidelityQuantumKernel (replaces quantum_instance)
kernel = FidelityQuantumKernel(feature_map=feature_map)

# Train QSVM classifier on a small subset of Iris
X, y = load_iris(return_X_y=True)
X = X[:, :2]  # use 2 features so the feature map fits
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

qsvc = QSVC(quantum_kernel=kernel)
qsvc.fit(X_train[:20], y_train[:20])  # small sample - QSVCE is expensive
print("Qiskit Machine Learning ready. Test score:", qsvc.score(X_test[:10], y_test[:10]))
            `, 'python', 'Qiskit: Quantum Machine Learning (1.0+)'),
            aiIntegration: `Qiskit Machine Learning provides quantum kernels for SVM classification, quantum neural networks, and quantum feature maps. Note: quantum advantage for ML is largely theoretical and problem-dependent - treat these as research tools, not production shortcuts.`
        },
        pennylane: {
            name: 'PennyLane',
            description: 'Xanadu quantum machine learning framework',
            // Last verified: 2026-12
            installation: 'pip install "pennylane>=0.37" "pennylane-lightning>=0.37" "torch>=2.4"',
            helloWorld: createCodeBlock(`
import pennylane as qml
import torch
import torch.nn as nn

# Hybrid Quantum-Classical Neural Network
dev = qml.device("lightning.qubit", wires=4)

@qml.qnode(dev, interface="torch")
def quantum_circuit(inputs, weights):
    # Encode classical data into quantum state
    for i in range(4):
        qml.RY(inputs[i] * torch.pi, wires=i)

    # Variational layers
    for i in range(4):
        qml.RY(weights[i], wires=i)

    for i in range(3):
        qml.CNOT(wires=[i, i+1])

    return [qml.expval(qml.PauliZ(i)) for i in range(4)]

# Create hybrid model
class HybridModel(nn.Module):
    def __init__(self):
        super().__init__()
        self.qlayer = qml.qnn.TorchLayer(quantum_circuit, weight_shapes={"weights": 4})
        self.classical = nn.Linear(4, 2)

    def forward(self, x):
        return self.classical(self.qlayer(x))

model = HybridModel()
print("PennyLane Hybrid Quantum Neural Network ready!")
            `, 'python', 'PennyLane: Hybrid Quantum Neural Network'),
            aiIntegration: `PennyLane enables seamless integration of quantum circuits as layers in classical deep learning models, supporting PyTorch, TensorFlow, and JAX.`
        },
        tensorflow_quantum: {
            name: 'TensorFlow Quantum',
            description: 'Google quantum machine learning library',
            // Last verified: 2026-12
            installation: 'pip install "tensorflow-quantum>=0.7" "cirq>=1.4"',
            helloWorld: createCodeBlock(`
import tensorflow as tf
import tensorflow_quantum as tfq
import cirq

# Quantum Neural Network with TensorFlow Quantum
# Define quantum circuit
qubits = cirq.GridQubit.rect(1, 4)
circuit = cirq.Circuit(
    cirq.X.on_each(*qubits),
    cirq.H.on_each(*qubits),
    cirq.CNOT(qubits[0], qubits[1]),
    cirq.CNOT(qubits[2], qubits[3]),
    cirq.measure(*qubits, key='result')
)

# Create quantum layer
quantum_layer = tfq.layers.PQC(
    circuit,
    readout_operators=[cirq.Z(qubits[0]) * cirq.X(qubits[1])]
)

# Build hybrid model
model = tf.keras.Sequential([
    tf.keras.layers.Input(shape=(), dtype=tf.string),
    tfq.layers.ControlledPQC(circuit, cirq.Z(qubits[0])),
    tf.keras.layers.Dense(2, activation='softmax')
])

print("TensorFlow Quantum Hybrid Model ready!")
            `, 'python', 'TensorFlow Quantum: Hybrid QNN'),
            aiIntegration: `TensorFlow Quantum integrates with TensorFlow to create hybrid quantum-classical models for machine learning tasks.`
        },
        cirq: {
            name: 'Cirq',
            description: 'Google quantum framework for NISQ devices with AI applications',
            // Last verified: 2026-12
            installation: 'pip install "cirq>=1.4"',
            helloWorld: createCodeBlock(`
import cirq
import numpy as np

# Quantum circuit for AI data processing
q0, q1, q2 = cirq.LineQubit.range(3)

# Quantum feature embedding circuit
circuit = cirq.Circuit(
    # Encode classical data
    cirq.rx(np.pi * 0.5).on(q0),
    cirq.ry(np.pi * 0.3).on(q1),
    cirq.rz(np.pi * 0.7).on(q2),

    # Entangle qubits for feature correlation
    cirq.CNOT(q0, q1),
    cirq.CNOT(q1, q2),

    # Measure
    cirq.measure(q0, q1, q2, key='features')
)

# Simulate
simulator = cirq.Simulator()
result = simulator.run(circuit, repetitions=100)
print("Quantum feature embedding:", result.histogram(key='features'))
            `, 'python', 'Cirq: Quantum Feature Embedding'),
            aiIntegration: `Cirq can be used for quantum feature engineering, quantum data encoding, and as a backend for TensorFlow Quantum.`
        }
    };
    
    // =========================================================================
    // QUANTUM CLOUD PLATFORMS
    // =========================================================================
    const QUANTUM_CLOUD_GUIDES = {
        ibm_quantum: {
            name: 'IBM Quantum',
            description: 'IBM cloud-based quantum computing platform',
            setup: `
                <h4>IBM Quantum Setup</h4>
                <p><strong>Access:</strong> <a href="https://quantum-computing.ibm.com" target="_blank">quantum-computing.ibm.com</a></p>
                <p><strong>Installation (Last verified: 2026-12):</strong></p>
                <pre>pip install "qiskit>=1.1" "qiskit-ibm-runtime>=0.30"</pre>
                <p><strong>Authentication:</strong></p>
                <pre>from qiskit_ibm_runtime import QiskitRuntimeService
QiskitRuntimeService.save_account(channel="ibm_cloud", token="YOUR_TOKEN", overwrite=True)
service = QiskitRuntimeService()
backend = service.backend("ibm_brisbane")</pre>
                <p><strong>Features:</strong></p>
                <ul>
                    <li>Free access to real quantum computers (open plan)</li>
                    <li>Qiskit Runtime for optimized execution</li>
                    <li>Primitives V2 (Sampler, Estimator) - the modern API</li>
                    <li>Hybrid quantum-classical workflows</li>
                </ul>
            `,
            example: createCodeBlock(`
from qiskit import QuantumCircuit, transpile
from qiskit_ibm_runtime import QiskitRuntimeService, SamplerV2

# Connect to IBM Quantum
service = QiskitRuntimeService()
backend = service.backend("ibm_brisbane")

# Create and run circuit
qc = QuantumCircuit(2, 2)
qc.h(0)
qc.cx(0, 1)
qc.measure([0, 1], [0, 1])

# Transpile for real hardware
transpiled = transpile(qc, backend=backend, optimization_level=1)
sampler = SamplerV2(backend)
job = sampler.run([transpiled], shots=1024)
result = job.result()
print("IBM Quantum results:", result[0].data.c.get_counts())
            `, 'python', 'IBM Quantum: Real Hardware Execution (Qiskit 1.0+)')
        },
        amazon_braket: {
            name: 'Amazon Braket',
            description: 'AWS quantum computing service',
            setup: `
                <h4>Amazon Braket Setup</h4>
                <p><strong>Access:</strong> <a href="https://aws.amazon.com/braket" target="_blank">aws.amazon.com/braket</a></p>
                <p><strong>Installation:</strong></p>
                <pre>pip install "amazon-braket-sdk>=1.83"</pre>
                <p><strong>Features:</strong></p>
                <ul>
                    <li>Multiple quantum hardware providers</li>
                    <li>Hybrid quantum-classical algorithms</li>
                    <li>AWS integration with S3, Lambda, etc.</li>
                    <li>Quantum machine learning tools</li>
                </ul>
            `,
            example: createCodeBlock(`
from braket.circuits import Circuit
from braket.devices import LocalSimulator

# Create quantum circuit
device = LocalSimulator()
circuit = Circuit().h(0).cnot(0, 1).measure([0, 1])

# Run simulation
task = device.run(circuit, shots=1024)
result = task.result()
print("Braket results:", result.measurement_counts)
            `, 'python', 'Amazon Braket: Hybrid Algorithm')
        },
        google_quantum: {
            name: 'Google Quantum AI',
            description: 'Google cloud quantum computing platform',
            setup: `
                <h4>Google Quantum AI Setup</h4>
                <p><strong>Access:</strong> <a href="https://quantumai.google" target="_blank">quantumai.google</a></p>
                <p><strong>Installation:</strong></p>
                <pre>pip install "cirq>=1.4" "google-cloud-cirq>=0.2"</pre>
                <p><strong>Features:</strong></p>
                <ul>
                    <li>Sycamore processor access</li>
                    <li>Cirq framework for NISQ devices</li>
                    <li>TensorFlow Quantum integration</li>
                    <li>Quantum machine learning research</li>
                </ul>
            `,
            example: createCodeBlock(`
import cirq
from cirq.google import Engine, QuantumEngineProcessor

# Connect to Google Quantum AI
engine = Engine(project_id='your-project-id')
processor = QuantumEngineProcessor(processor_id='rainbow')

# Create circuit
qubits = cirq.LineQubit.range(2)
circuit = cirq.Circuit(cirq.H(qubits[0]), cirq.CNOT(qubits[0], qubits[1]), cirq.measure(*qubits))

# Run on quantum engine
result = engine.run(circuit=circuit, processor=processor, repetitions=1024)
print("Google Quantum results:", result.histogram(key='result'))
            `, 'python', 'Google Quantum AI: Sycamore Processor')
        },
        azure_quantum: {
            name: 'Azure Quantum',
            description: 'Microsoft cloud quantum computing platform',
            setup: `
                <h4>Azure Quantum Setup</h4>
                <p><strong>Access:</strong> <a href="https://azure.microsoft.com/en-us/products/quantum" target="_blank">azure.microsoft.com/products/quantum</a></p>
                <p><strong>Installation:</strong></p>
                <pre>pip install "azure-quantum>=2.0" "qiskit>=1.1"</pre>
                <p><strong>Features:</strong></p>
                <ul>
                    <li>Multiple quantum hardware partners</li>
                    <li>Q# language support</li>
                    <li>Integration with Azure ML</li>
                    <li>Hybrid quantum-classical workflows</li>
                </ul>
            `,
            example: createCodeBlock(`
from azure.quantum import Workspace
from qiskit import QuantumCircuit

# Connect to Azure Quantum
workspace = Workspace(resource_uri="your-resource-uri", location="eastus")

# Create circuit
qc = QuantumCircuit(2, 2)
qc.h(0)
qc.cx(0, 1)
qc.measure([0, 1], [0, 1])

# Submit to Azure Quantum
job = workspace.run(qc, "ibm-simulator", shots=1024)
result = job.result()
print("Azure Quantum results:", result.get_counts())
            `, 'python', 'Azure Quantum: Multi-Provider Access')
        }
    };
    
    // =========================================================================
    // INTERACTIVE LAB SYSTEM
    // =========================================================================
    // Real in-browser Python execution via Pyodide (WASM).
    // Falls back to a clearly-labeled simulated preview when Pyodide fails to
    // load or when the user's code imports packages Pyodide cannot satisfy
    // (tensorflow, torch, transformers, quantum SDKs, cloud clients).
    class AILab {
        constructor() {
            this.currentEnvironment = 'local';
            this.pyodide = null;
            this.pyodidePromise = null;
            this.pyodideLoading = false;
            // Packages shipped by Pyodide that we can pre-load. Last verified 2026-12.
            this.PYODIDE_VERSION = '0.26.2';
            this.PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${this.PYODIDE_VERSION}/full/`;
            // Packages Pyodide cannot satisfy in-browser; if the code imports
            // any of these, we skip real execution and fall back to preview.
            this.UNSUPPORTED_PACKAGES = [
                'tensorflow', 'keras', 'torch', 'transformers',
                'datasets', 'qiskit', 'pennylane', 'cirq',
                'braket', 'tensorflow_quantum', 'tfq',
                'langchain', 'openai', 'anthropic',
                'sagemaker', 'azureml', 'google.cloud', 'vertexai',
                'boto3', 'google-cloud'
            ];
        }

        // Lazily load Pyodide from CDN on first Run. Returns null if unavailable.
        async loadPyodide() {
            if (this.pyodidePromise) return this.pyodidePromise;
            this.pyodidePromise = (async () => {
                this.pyodideLoading = true;
                try {
                    // Inject the Pyodide loader script
                    if (!window.loadPyodide) {
                        await new Promise((resolve, reject) => {
                            const s = document.createElement('script');
                            s.src = this.PYODIDE_CDN + 'pyodide.js';
                            s.onload = resolve;
                            s.onerror = () => reject(new Error('Failed to download Pyodide loader'));
                            document.head.appendChild(s);
                        });
                    }
                    const py = await window.loadPyodide({ indexURL: this.PYODIDE_CDN });
                    // Pre-load common pure-Python packages available in Pyodide.
                    try {
                        await py.loadPackage(['numpy', 'pandas', 'scikit-learn', 'scipy', 'micropip']);
                    } catch (e) {
                        console.warn('[AILab] Some Pyodide packages failed to pre-load (continuing without them):', e.message);
                    }
                    this.pyodide = py;
                    console.log('[AILab] Pyodide runtime ready');
                    return py;
                } catch (e) {
                    console.warn('[AILab] Pyodide unavailable; will fall back to simulated preview:', e.message);
                    this.pyodide = null;
                    return null;
                } finally {
                    this.pyodideLoading = false;
                }
            })();
            return this.pyodidePromise;
        }

        // True if the code appears to import a package Pyodide cannot satisfy.
        // We check at the import-statement level (not substring) so that
        // `from sklearn.datasets import load_iris` does NOT trigger the
        // `datasets` rule (sklearn.datasets is a submodule of sklearn, not
        // the HuggingFace `datasets` library).
        _usesUnsupported(code) {
            const lines = code.split(/\r?\n/);
            return this.UNSUPPORTED_PACKAGES.some(p => {
                // escape any literal dots in the package name
                const pe = p.replace(/[.\\^$*+?()[\]{}|]/g, '\\$&');
                const imp1 = new RegExp('^\\s*import\\s+' + pe + '\\b');
                const imp2 = new RegExp('^\\s*from\\s+' + pe + '(?:\\s|\\.|$)');
                return lines.some(l => imp1.test(l) || imp2.test(l));
            });
        }

        // Run Python code. Tries real Pyodide execution first; falls back to a
        // clearly-labeled simulated preview when Pyodide cannot satisfy the code.
        async runCode(code, language = 'python') {
            const trimmed = (code || '').trim();
            if (!trimmed) {
                return { success: false, mode: 'note', output: "No code to run. Type some Python above and click Run, or use Open in Colab for real execution." };
            }

            // If the code uses a package Pyodide can't satisfy, skip real execution
            // and tell the learner why. This still teaches them something honest.
            if (this._usesUnsupported(trimmed)) {
                const pkg = this.UNSUPPORTED_PACKAGES.find(p => trimmed.toLowerCase().includes(p.toLowerCase()));
                return {
                    success: true,
                    mode: 'preview',
                    output: `── Cannot run in browser (Pyodide) ──\n` +
                            `This code appears to use "${pkg}", which is not available in the in-browser Python runtime.` +
                            `\nPyodide supports numpy, pandas, scikit-learn, scipy, and other pure-Python packages. For TensorFlow, PyTorch, Transformers, quantum SDKs, cloud clients, and LangChain, use the ` +
                            `"Open in Colab" button.\n\n` +
                            `──────── Simulated preview below ────────\n\n` +
                            this._previewFor(trimmed).replace(/^── SIMULATED PREVIEW ──.*?──+\n+/s, '')
                };
            }

            // Try real execution
            const py = await this.loadPyodide();
            if (py) {
                const out = { text: '' };
                py.setStdout({ batched: (s) => { out.text += s; } });
                py.setStderr({ batched: (s) => { out.text += s; } });
                try {
                    await py.runPythonAsync(trimmed);
                    const resultText = (out.text || '').trim();
                    return {
                        success: true,
                        mode: 'pyodide',
                        output: resultText || '(ran without printed output)'
                    };
                } catch (e) {
                    // Real execution failed (name errors, syntax errors, missing
                    // optional deps). Show the error AND a fallback preview.
                    return {
                        success: true,
                        mode: 'pyodide-error',
                        output: `── Python error ──\n${e.message || e}\n\n` +
                                `──────── Simulated preview below (for reference) ────────\n\n` +
                                this._previewFor(trimmed).replace(/^── SIMULATED PREVIEW ──.*?──+\n+/s, '')
                    };
                }
            }

            // Pyodide didn't load — simulated preview
            return { success: true, mode: 'preview', output: this._previewFor(trimmed) };
        }

        _previewFor(code) {
            const disclaimer = "── SIMULATED PREVIEW ──\nThis is a mock of what the output might look like.\nFor real execution, click \"Open in Colab\" above the code block.\n──────────────────────────\n\n";
            if (code.includes('sklearn')) {
                return disclaimer + "Accuracy: 0.97\nPrecision: 0.98\nRecall: 0.96\nF1 Score: 0.97\n\nModel: RandomForestClassifier(n_estimators=100)";
            }
            if (code.includes('tensorflow') || code.includes('keras')) {
                return disclaimer + "Epoch 1/5: loss=0.45, accuracy=0.82\nEpoch 2/5: loss=0.21, accuracy=0.91\nEpoch 3/5: loss=0.12, accuracy=0.96\nEpoch 4/5: loss=0.08, accuracy=0.98\nEpoch 5/5: loss=0.05, accuracy=0.99\n\nFinal test accuracy: 0.97";
            }
            if (code.includes('transformers') || code.includes('pipeline')) {
                return disclaimer + "Task: text-classification\nInput: 'I love this course!'\nOutput: [{'label': 'POSITIVE', 'score': 0.9987}]\n\nModel: distilbert-base-uncased-finetuned-sst-2-english";
            }
            if (code.includes('qiskit')) {
                return disclaimer + "Circuit: Bell State (2 qubits)\nBackend: Aer Simulator\nShots: 1024\nResults: {'00': 512, '11': 512}";
            }
            if (code.includes('pennylane') || code.includes('qml')) {
                return disclaimer + "Device: lightning.qubit (4 wires)\nExpectation values: [0.87, -0.23, 0.65, -0.12]";
            }
            if (code.includes('tensorflow_quantum') || code.includes('tfq')) {
                return disclaimer + "Circuit: PQC with 4 qubits\nEpoch 1/3: quantum_loss=0.45\nEpoch 2/3: quantum_loss=0.21\nEpoch 3/3: quantum_loss=0.12";
            }
            if (code.includes('cirq')) {
                return disclaimer + "Circuit: 3 qubits with entanglement\nRepetitions: 100\nResults: {'000': 12, '001': 15, '010': 18, '011': 14, '100': 11, '101': 13, '110': 10, '111': 17}";
            }
            if (code.includes('braket')) {
                return disclaimer + "Device: LocalSimulator\nCircuit: Bell State\nShots: 1024\nResults: {'00': 508, '11': 516}";
            }
            if (code.includes('langchain')) {
                return disclaimer + "Chain invoked.\nOutput: 'QuantumLeap AI - the learning platform of the future.'";
            }
            return disclaimer + "(no preview available for this code - try Open in Colab for real execution)";
        }

        createInteractiveLab() {
            return `
                <div class="ai-lab" style="margin: 2rem 0; padding: 1.5rem; background: var(--surface-light); border-radius: 8px; border: 1px solid var(--border-color);">
                    <h3 style="color: #a5d4ff; margin-bottom: 1rem;">💻 Interactive AI Lab</h3>
                    <p style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 1rem;">
                        Runs in <strong>real Python in your browser</strong> via Pyodide (numpy / pandas / scikit-learn / scipy supported).
                        For TensorFlow, PyTorch, Transformers, quantum SDKs, and LangChain, use <strong>Open in Colab</strong>.
                    </p>
                    <div class="lab-environment" style="display: flex; gap: 1rem; margin-bottom: 1rem; flex-wrap: wrap;">
                        <select id="labEnvironment" aria-label="Select environment" style="padding: 0.5rem; border-radius: 4px; border: 1px solid var(--border-color); background: var(--surface-color); color: var(--text-primary);">
                            <option value="local">💾 Local (Pyodide)</option>
                            <option value="colab">☁️ Google Colab</option>
                            <option value="sagemaker">☁️ SageMaker</option>
                            <option value="vertex">☁️ Vertex AI</option>
                            <option value="ibm_quantum">⚫️ IBM Quantum</option>
                            <option value="braket">⚫️ Amazon Braket</option>
                            <option value="google_quantum">⚫️ Google Quantum</option>
                            <option value="azure_quantum">⚫️ Azure Quantum</option>
                        </select>
                        <select id="labLibrary" aria-label="Select library" style="padding: 0.5rem; border-radius: 4px; border: 1px solid var(--border-color); background: var(--surface-color); color: var(--text-primary);">
                            <option value="scikit_learn">🧮 scikit-learn</option>
                            <option value="tensorflow">🤖 TensorFlow (Colab)</option>
                            <option value="pytorch">⚡ PyTorch (Colab)</option>
                            <option value="transformers">🨄 Transformers (Colab)</option>
                            <option value="langchain">🔗 LangChain (Colab)</option>
                            <option value="qiskit">⚫️ Qiskit (Colab)</option>
                            <option value="pennylane">⚫️ PennyLane (Colab)</option>
                            <option value="tensorflow_quantum">⚫️ TensorFlow Quantum (Colab)</option>
                            <option value="cirq">⚫️ Cirq (Colab)</option>
                        </select>
                        <a id="labColabLink" href="https://colab.research.google.com/#create=true" target="_blank" rel="noopener" class="btn-small" style="padding: 0.5rem 0.75rem; background: var(--ai-orange); color: var(--text-inverse); text-decoration: none; border-radius: 4px;">☁️ Open in Colab</a>
                    </div>
                    <div class="lab-editor" style="background: var(--code-bg); border-radius: 4px; overflow: hidden;">
                        <div class="editor-header" style="padding: 0.5rem; background: var(--surface-light); border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
                            <span style="color: var(--text-muted); font-size: 0.875rem;">Code Editor</span>
                            <button class="btn-small" onclick="aiLab.runCurrentCode()" aria-label="Run code" style="padding: 0.25rem 0.5rem; font-size: 0.875rem;">▶ Run</button>
                        </div>
                        <textarea id="codeEditor" style="width: 100%; height: 200px; padding: 1rem; font-family: monospace; font-size: 0.875rem; background: transparent; color: var(--text-primary); border: none; resize: none;" placeholder="Write your Python code here...">
# scikit-learn runs in real Python via Pyodide
from sklearn.ensemble import RandomForestClassifier
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split

# Load data
iris = load_iris()
X, y = iris.data, iris.target

# Split data
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# Train model
model = RandomForestClassifier(n_estimators=100, random_state=42)
model.fit(X_train, y_train)

# Evaluate
accuracy = model.score(X_test, y_test)
print(f"Model Accuracy: {accuracy:.2f}")
                        </textarea>
                    </div>
                    <div class="lab-output" style="margin-top: 1rem; padding: 1rem; background: var(--surface-color); border-radius: 4px; min-height: 100px; font-family: monospace; font-size: 0.875rem; white-space: pre-wrap;">
                        <span style="color: var(--text-muted);">Output will appear here after running...</span>
                    </div>
                </div>
            `;
        }

        // Run the code currently in the lab textarea. Shows clear status during
        // first-time Pyodide load (which can take a few seconds over the network).
        async runCurrentCode() {
            const editor = document.getElementById('codeEditor');
            const output = document.querySelector('.ai-lab .lab-output');
            if (!editor || !output) return;

            output.innerHTML = '<span style="color: var(--ai-orange);">⏳ Loading Pyodide runtime (first run only)...</span>';
            try {
                const result = await this.runCode(editor.value);
                // Label the output according to its mode
                let label;
                let labelColor;
                if (result.mode === 'pyodide') { label = '✓ Real Python output (Pyodide)'; labelColor = 'var(--ai-green)'; }
                else if (result.mode === 'pyodide-error') { label = '⚠ Python execution error'; labelColor = 'var(--ai-red)'; }
                else if (result.mode === 'preview') { label = 'ℹ Simulated preview'; labelColor = 'var(--ai-orange)'; }
                else { label = 'Note'; labelColor = 'var(--ai-red)'; }

                if (result.success) {
                    output.innerHTML = `<span style="color: ${labelColor};">${label}:</span>\n` + (result.output || '');
                } else {
                    output.innerHTML = `<span style="color: ${labelColor};">Note:</span> ` + result.output;
                }
            } catch (error) {
                output.innerHTML = '<span style="color: var(--ai-red);">Error:</span> ' + error.message;
            }
        }

        // Run userCode with assertCode appended (P1 autograded labChecks).
        // The assertCode must print LABCHECK_PASS as its last statement when
        // every assert holds; any exception means FAIL. Returns PASS/FAIL.
        async checkCode(userCode, assertCode) {
            const combined = (userCode || '') + '\n\n# --- autograder asserts (do not edit) ---\n' + (assertCode || '');
            if (this._usesUnsupported(combined)) {
                return { success: false, mode: 'preview', output: 'This check needs a package Pyodide cannot run in-browser. Use Open in Colab.' };
            }
            const py = await this.loadPyodide();
            if (!py) {
                return { success: false, mode: 'preview', output: 'Pyodide runtime unavailable (offline?). Reconnect and retry, or use Open in Colab.' };
            }
            const out = { text: '' };
            py.setStdout({ batched: (s) => { out.text += s; } });
            py.setStderr({ batched: (s) => { out.text += s; } });
            try {
                await py.runPythonAsync(combined);
                const text = (out.text || '');
                if (text.includes('LABCHECK_PASS')) {
                    return { success: true, mode: 'pyodide', output: '✓ PASS — ' + text.trim().split('\n').filter(l => l && l !== 'LABCHECK_PASS').join('\n') };
                }
                return { success: false, mode: 'pyodide-error', output: 'Check ran but did not print LABCHECK_PASS. An assert may have been deleted — restore the asserts section.' };
            } catch (e) {
                return { success: false, mode: 'pyodide-error', output: '✗ FAIL\n' + (e.message || e) };
            }
        }
    }

    window.aiLab = new AILab();
    // Expose runCurrentCode on the instance as well as a global for the inline onclick
    window.runCurrentCode = () => window.aiLab.runCurrentCode();

    // =========================================================================
    // RENDER HELPERS - wire the lab and cloud guides into lesson content
    // =========================================================================

    // Render the interactive lab into a lesson. Call from a lesson's content as
    // ${renderInteractiveLab()} - returns HTML that mounts the lab on demand.
    function renderInteractiveLab() {
        // We render a placeholder div; the actual lab is built lazily by
        // mountInteractiveLab() so we don't double-create the textarea.
        return `<div class="interactive-lab-mount" data-mount="lab"></div>`;
    }

    // Render a cloud-guide block into a lesson by key.
    function renderCloudGuide(key) {
        const guide = CLOUD_GUIDES[key];
        if (!guide) return '';
        return `
            <div class="cloud-guide" style="margin: 1.5rem 0; padding: 1.25rem; background: var(--surface-light); border-radius: 8px; border-left: 4px solid var(--ai-blue);">
                <h4 style="margin-bottom: 0.5rem;">☁️ ${guide.name}</h4>
                <p style="color: var(--text-muted); font-size: 0.875rem; margin-bottom: 0.75rem;">${guide.description}</p>
                ${guide.setup}
                <details style="margin-top: 0.75rem;">
                    <summary style="cursor: pointer; color: #a5d4ff; font-size: 0.875rem;">Show example code</summary>
                    <div style="margin-top: 0.5rem;">${guide.example}</div>
                </details>
            </div>
        `;
    }

    // Render a quantum cloud guide by key.
    // P4: currently uncalled (sole caller was the quantum lesson, now in
    // quantum-course/). Kept for the P5 loader; remove if still unused then.
    function renderQuantumCloudGuide(key) {
        const guide = QUANTUM_CLOUD_GUIDES[key];
        if (!guide) return '';
        return `
            <div class="cloud-guide" style="margin: 1.5rem 0; padding: 1.25rem; background: var(--surface-light); border-radius: 8px; border-left: 4px solid var(--ai-purple);">
                <h4 style="margin-bottom: 0.5rem;">⚫️ ${guide.name}</h4>
                <p style="color: var(--text-muted); font-size: 0.875rem; margin-bottom: 0.75rem;">${guide.description}</p>
                ${guide.setup}
                <details style="margin-top: 0.75rem;">
                    <summary style="cursor: pointer; color: var(--ai-purple); font-size: 0.875rem;">Show example code</summary>
                    <div style="margin-top: 0.5rem;">${guide.example}</div>
                </details>
            </div>
        `;
    }

    // Render autograded labChecks into a lesson. Call from a lesson's content
    // as ${renderLabChecks('lesson_id')} — the checks themselves are read from
    // COURSE_DATA at mount time (P1), so content templates stay declarative.
    function escapeHtml(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    function renderLabChecks(lessonId) {
        return `<div class="labchecks-mount" data-labchecks="${lessonId}"></div>`;
    }

    // After a lesson is rendered, resolve each [data-labchecks] placeholder
    // against COURSE_DATA and inject the check cards. Called from main.js
    // showLesson alongside mountInteractiveLabs.
    window.mountLabChecks = function(container) {
        const mounts = (container || document).querySelectorAll('[data-labchecks]');
        mounts.forEach(mount => {
            if (mount.dataset.mounted === '1') return;
            const lessonId = mount.dataset.labchecks;
            const lesson = window.course ? window.course.findLesson(lessonId) : null;
            const checks = (lesson && lesson.labChecks) || [];
            if (!checks.length) { mount.dataset.mounted = '1'; return; }
            mount.innerHTML = `
                <div class="lesson-section">
                    <h3>🧪 Graded Checks (run in your browser)</h3>
                    <p style="font-size: 0.85rem; color: var(--text-muted);">Complete the TODO in each exercise and click <strong>Check</strong>. Passing is saved to your progress.</p>
                    ${checks.map((c, i) => `
                    <div class="labcheck" id="labcheck-${lessonId}-${c.id}" style="margin: 1rem 0; padding: 1rem; background: var(--surface-light); border-radius: 8px; border: 1px solid var(--border-color);">
                        <p style="margin-bottom: 0.5rem;"><strong>${i + 1}. ${escapeHtml(c.prompt.split('\n')[0])}</strong>
                        <span class="labcheck-badge" style="font-size: 0.75rem; color: var(--text-muted);"></span></p>
                        <p style="font-size: 0.85rem; color: var(--text-secondary); white-space: pre-wrap;">${escapeHtml(c.prompt)}</p>
                        ${(c.kind === 'pyodide-assert') ? `
                        <textarea id="labcheck-code-${lessonId}-${c.id}" aria-label="Exercise code editor" style="width: 100%; height: 180px; padding: 0.75rem; font-family: monospace; font-size: 0.8rem; background: var(--code-bg); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 4px; resize: vertical;">${escapeHtml(c.starterCode || '')}</textarea>
                        <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem; align-items: center;">
                            <button class="btn-small" onclick="runLabCheck('${lessonId}', '${c.id}')" aria-label="Run check" style="padding: 0.25rem 0.75rem;">▶ Check</button>
                        </div>
                        <div class="labcheck-output" style="margin-top: 0.5rem; padding: 0.75rem; background: var(--surface-color); border-radius: 4px; min-height: 2rem; font-family: monospace; font-size: 0.8rem; white-space: pre-wrap;"><span style="color: var(--text-muted);">Result will appear here…</span></div>
                        ` : `
                        <p style="font-size: 0.85rem;">Kind <code>${escapeHtml(c.kind)}</code>: copy the starter into Colab, run the asserts there, and self-report. In-browser execution for this check lands with the P5 codeblocks CI.</p>
                        ${(c.starterCode) ? `<pre style="padding: 0.75rem; background: var(--code-bg); border-radius: 4px; overflow-x: auto; font-size: 0.8rem;" tabindex="0" role="region" aria-label="Code block">${escapeHtml(c.starterCode)}</pre>` : ''}
                        `}
                    </div>`).join('')}
                </div>`;
            mount.dataset.mounted = '1';
            // Restore PASS badges for already-passed checks
            if (window.course && window.course.labChecksPassed && window.course.labChecksPassed[lessonId]) {
                window.course.labChecksPassed[lessonId].forEach(cid => {
                    const card = mount.querySelector(`#labcheck-${lessonId}-${cid} .labcheck-badge`);
                    if (card) card.textContent = '✓ passed';
                });
            }
        });
    };

    // Run a single pyodide-assert check from its card. Exposed for inline onclick.
    window.runLabCheck = async function(lessonId, checkId) {
        const lesson = window.course ? window.course.findLesson(lessonId) : null;
        const check = lesson && lesson.labChecks ? lesson.labChecks.find(c => c.id === checkId) : null;
        const card = document.getElementById(`labcheck-${lessonId}-${checkId}`);
        const out = card ? card.querySelector('.labcheck-output') : null;
        const editor = document.getElementById(`labcheck-code-${lessonId}-${checkId}`);
        if (!check || !out || !editor) return;
        out.innerHTML = '<span style="color: var(--ai-orange);">⏳ Running check (first run loads Pyodide)…</span>';
        try {
            const result = await window.aiLab.checkCode(editor.value, check.assertCode);
            const color = result.success ? 'var(--ai-green)' : 'var(--ai-red)';
            out.innerHTML = `<span style="color: ${color};">` + escapeHtml(result.output) + '</span>';
            if (result.success && window.course) {
                window.course.markLabCheckPassed(lessonId, checkId);
                const badge = card.querySelector('.labcheck-badge');
                if (badge) badge.textContent = '✓ passed';
            }
        } catch (e) {
            out.innerHTML = '<span style="color: var(--ai-red);">Error: ' + escapeHtml(e.message || e) + '</span>';
        }
    };

    // Portfolio submission widget (P2). ${renderCapstoneSubmit('rag-chatbot')}
    // renders a placeholder; mountCapstoneSubmit injects the self-score form.
    // Submissions persist via course.markCapstoneSubmitted and gate the
    // completion badge (see main.js completeCourse).
    function renderCapstoneSubmit(capstoneId) {
        return `<div class="capstone-submit-mount" data-capstone-submit="${capstoneId}"></div>`;
    }

    window.mountCapstoneSubmit = function(container) {
        const mounts = (container || document).querySelectorAll('[data-capstone-submit]');
        mounts.forEach(mount => {
            if (mount.dataset.mounted === '1') return;
            const cid = mount.dataset.capstoneSubmit;
            const sub = window.course && window.course.capstonesSubmitted ? window.course.capstonesSubmitted[cid] : null;
            const R = window.Rubric;
            const rubric = R ? R.getRubric(cid) : null;
            const saved = sub || null;
            const rowsHtml = rubric ? rubric.rows.map(row => {
                const savedScore = saved && saved.scores && saved.scores[row.key] !== undefined && saved.scores[row.key] !== null
                    ? String(saved.scores[row.key]) : '';
                const savedLink = saved && saved.links && saved.links[row.key] ? saved.links[row.key] : '';
                const opts = [0, 1, 2, 3, 4].map(v =>
                    `<option value="${v}"${savedScore === String(v) ? ' selected' : ''}>${v}</option>`).join('');
                return `<div class="rubric-row">
                    <label for="capstone-score-${cid}-${row.key}"><span class="rubric-label">${escapeHtml(row.label)}</span><span class="rubric-hint">0–4 · pass ≥3</span></label>
                    <select id="capstone-score-${cid}-${row.key}" class="rubric-score" data-rubric-score="${row.key}" aria-label="${escapeHtml(row.label)} score 0 to 4" onchange="updateCapstoneTotal('${cid}')">
                        <option value="">–</option>${opts}
                    </select>
                    <input id="capstone-link-${cid}-${row.key}" class="rubric-link" data-rubric-link="${row.key}" type="text"
                        placeholder="Evidence link for ${escapeHtml(row.label)}" aria-label="${escapeHtml(row.label)} evidence link" value="${escapeHtml(savedLink)}">
                </div>`;
            }).join('') : '';
            const statusLine = saved
                ? `✓ Submitted: self-score ${escapeHtml(String(saved.selfScore))}/20${saved.passed === false ? ' (below pass)' : saved.passed === true ? ' (pass)' : ''} on ${escapeHtml(saved.date)}`
                : 'Not yet submitted. Finish SUBMISSION.md, score each rubric row 0–4 (pass: ≥14/20 with ≥3 in every row), add evidence links, then submit.';
            mount.innerHTML = `
                <div class="capstone-submit" style="padding: 1rem; background: var(--surface-light); border-radius: 8px; border: 1px solid var(--border-color);">
                    <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.75rem;">${statusLine}</p>
                    <div class="rubric-grid">${rowsHtml}</div>
                    <div class="rubric-footer">
                        <span id="capstone-total-${cid}" class="rubric-total" role="status" aria-live="polite">Total: – / 20 (score every row)</span>
                        <button class="btn-small" onclick="submitCapstone('${cid}')" style="padding: 0.4rem 0.75rem;">Submit self-grade</button>
                    </div>
                </div>`;
            mount.dataset.mounted = '1';
            if (saved && R) window.updateCapstoneTotal(cid);
        });
    };

    window.updateCapstoneTotal = function(capstoneId) {
        const totalEl = document.getElementById(`capstone-total-${capstoneId}`);
        const R = window.Rubric;
        if (!totalEl || !R) return;
        const scores = {};
        document.querySelectorAll(`[data-capstone-submit="${capstoneId}"] [data-rubric-score]`).forEach(el => {
            if (el.value !== '') scores[el.dataset.rubricScore] = parseInt(el.value, 10);
        });
        const total = R.totalScore(capstoneId, scores);
        if (total === null) { totalEl.textContent = 'Total: – / 20 (score every row)'; return; }
        const ok = R.passed(capstoneId, scores);
        totalEl.textContent = `Total: ${total} / 20 — ${ok ? '✓ pass' : 'needs ≥14 and ≥3 on every row'}`;
    };

    window.submitCapstone = function(capstoneId) {
        const R = window.Rubric;
        const rubric = R ? R.getRubric(capstoneId) : null;
        if (!rubric) { alert('Rubric not found for ' + capstoneId); return; }
        const scores = {}, links = {};
        document.querySelectorAll(`[data-capstone-submit="${capstoneId}"] [data-rubric-score]`).forEach(el => {
            const v = el.value === '' ? NaN : parseInt(el.value, 10);
            if (Number.isInteger(v) && v >= 0 && v <= R.MAX_ROW) scores[el.dataset.rubricScore] = v;
        });
        document.querySelectorAll(`[data-capstone-submit="${capstoneId}"] [data-rubric-link]`).forEach(el => {
            const v = el.value.trim();
            if (v) links[el.dataset.rubricLink] = v;
        });
        const total = R.totalScore(capstoneId, scores);
        if (total === null) {
            alert('Score every rubric row (0–4) before submitting.');
            return;
        }
        const linkValues = Object.values(links);
        if (linkValues.length === 0) {
            alert('Add at least one evidence link (repo, PR, report, or folder) so a reviewer can verify.');
            return;
        }
        const passed = R.passed(capstoneId, scores);
        if (window.course) {
            window.course.markCapstoneSubmitted(capstoneId, total, linkValues[0], { scores: scores, links: links, passed: passed });
        }
    };

    // P4 B7: in-browser WebGPU capability probe used by the local-on-device lesson.
    window.runWebGPUProbe = async function(outputId) {
        const el = document.getElementById(outputId);
        if (!el) return;
        if (typeof navigator === 'undefined' || !navigator.gpu) {
            el.textContent = 'WebGPU not available in this browser (use a recent desktop Chrome/Edge).';
            return;
        }
        try {
            const adapter = await navigator.gpu.requestAdapter();
            if (!adapter) {
                el.textContent = 'No compatible WebGPU adapter found on this device.';
                return;
            }
            const info = adapter.info || {};
            const desc = [info.vendor, info.architecture].filter(Boolean).join(' ');
            el.textContent = 'WebGPU adapter available' + (desc ? ` (${desc})` : '') + ' — WebLLM can run a quantized model here once weights are downloaded and cached.';
        } catch (e) {
            el.textContent = 'WebGPU probe failed: ' + (e && e.message ? e.message : String(e));
        }
    };

    // After a lesson is rendered, find any .interactive-lab-mount placeholders
    // and inject the real lab HTML. Called from main.js showLesson.
    window.mountInteractiveLabs = function(container) {
        const mounts = (container || document).querySelectorAll('[data-mount="lab"]');
        mounts.forEach(mount => {
            // Avoid double-mounting
            if (mount.dataset.mounted === '1') return;
            mount.innerHTML = window.aiLab.createInteractiveLab();
            mount.dataset.mounted = '1';
        });
    };
    
}
