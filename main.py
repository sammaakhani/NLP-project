
import os
import time
import logging
import torch
from typing import List, Optional, Dict
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import numpy as np
from sentence_transformers import SentenceTransformer
from transformers import pipeline
from functools import lru_cache

# --- Configuration & Logging ---
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("NLPAssist-Local")

app = FastAPI(title="NLPAssist+ Local RAG Service")

# Enable CORS for React Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Initialize Embedding Model (Sentence Transformers)
# Runs locally on CPU/GPU
logger.info("Loading Embedding Model: all-MiniLM-L6-v2")
embed_model = SentenceTransformer('all-MiniLM-L6-v2')

# 2. Initialize Local LLM (TinyLlama - 1.1B Parameters)
# NO API REQUIRED. This downloads and runs the model locally.
# TinyLlama is ideal for student projects as it runs on standard laptops.
logger.info("Loading Local LLM: TinyLlama-1.1B-Chat-v1.0")
try:
    generator = pipeline(
        "text-generation", 
        model="TinyLlama/TinyLlama-1.1B-Chat-v1.0", 
        torch_dtype=torch.float32, 
        device=-1 # Set to 0 if GPU is available
    )
except Exception as e:
    logger.error(f"Failed to load local LLM: {e}")
    generator = None

# --- Data Models ---
class DocumentIn(BaseModel):
    id: str
    title: str
    content: str

class QueryIn(BaseModel):
    query: str

class Source(BaseModel):
    id: str
    docTitle: str
    snippet: str
    score: float

class QueryResponse(BaseModel):
    answer: str
    sources: List[Source]
    confidence: float

# --- Local Vector Store ---
class VectorStore:
    def __init__(self):
        self.chunks = []
        self.embeddings = []

    def add_document(self, doc_id: str, title: str, content: str):
        # Recursive Character Chunking
        chunk_size = 400
        overlap = 50
        text = content.replace('\n', ' ')
        
        new_chunks = []
        for i in range(0, len(text), chunk_size - overlap):
            chunk_text = text[i:i + chunk_size]
            new_chunks.append({
                "id": f"{doc_id}-{len(new_chunks)}",
                "docId": doc_id,
                "docTitle": title,
                "text": chunk_text
            })
        
        # Local Embedding Generation
        texts = [c["text"] for c in new_chunks]
        embeddings = embed_model.encode(texts)
        
        self.chunks.extend(new_chunks)
        if len(self.embeddings) == 0:
            self.embeddings = embeddings
        else:
            self.embeddings = np.vstack([self.embeddings, embeddings])
        
        return len(new_chunks)

    def search(self, query: str, k: int = 3) -> List[Source]:
        if not self.chunks:
            return []
            
        query_vec = embed_model.encode([query])[0]
        
        # Cosine Similarity via NumPy
        norm_query = query_vec / np.linalg.norm(query_vec)
        norm_embeddings = self.embeddings / np.linalg.norm(self.embeddings, axis=1, keepdims=True)
        
        similarities = np.dot(norm_embeddings, norm_query)
        top_indices = np.argsort(similarities)[-k:][::-1]
        
        results = []
        for idx in top_indices:
            results.append(Source(
                id=self.chunks[idx]["id"],
                docTitle=self.chunks[idx]["docTitle"],
                snippet=self.chunks[idx]["text"],
                score=float(similarities[idx])
            ))
        return results

vector_store = VectorStore()

# --- API Endpoints ---

@app.post("/api/ingest")
async def ingest_document(doc: DocumentIn):
    try:
        logger.info(f"Indexing Document: {doc.title}")
        num_chunks = vector_store.add_document(doc.id, doc.title, doc.content)
        return {"status": "success", "chunks": num_chunks, "mode": "local"}
    except Exception as e:
        logger.error(f"Ingestion error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/ask", response_model=QueryResponse)
async def ask_question(payload: QueryIn):
    if not generator:
         raise HTTPException(status_code=503, detail="Local LLM not loaded")
         
    query = payload.query
    
    # 1. Retrieval Phase
    sources = vector_store.search(query)
    
    if not sources:
        return QueryResponse(
            answer="I searched the local knowledge base but found no relevant context to answer this question.",
            sources=[],
            confidence=0.0
        )

    # 2. Generation Phase (Local LLM)
    context_text = "\n".join([f"Document [{s.docTitle}]: {s.snippet}" for s in sources])
    
    # Chat Template for TinyLlama
    prompt = f"<|system|>\nYou are a helpful assistant for IQRA University. Use the provided context to answer the user's question. Be concise and strictly factual. If the context doesn't contain the answer, say you don't know.\n\nCONTEXT:\n{context_text}<|user|>\n{query}<|assistant|>\n"
    
    try:
        start_time = time.time()
        outputs = generator(
            prompt, 
            max_new_tokens=200, 
            do_sample=True, 
            temperature=0.7, 
            top_k=50, 
            top_p=0.95
        )
        
        full_text = outputs[0]["generated_text"]
        # Extract only the assistant's part
        answer = full_text.split("<|assistant|>\n")[-1].strip()
        
        gen_time = time.time() - start_time
        logger.info(f"Local Inference completed in {gen_time:.2f}s")

        confidence = sum([s.score for s in sources]) / len(sources)
        
        return QueryResponse(
            answer=answer,
            sources=sources,
            confidence=confidence
        )
    except Exception as e:
        logger.error(f"Local Generation Error: {str(e)}")
        raise HTTPException(status_code=500, detail="Local generation failed")

@app.get("/api/health")
async def health():
    return {
        "status": "online", 
        "embeddings": "all-MiniLM-L6-v2", 
        "llm": "TinyLlama-1.1B-Chat (Local)",
        "device": "CPU"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
