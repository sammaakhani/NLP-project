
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

# --- Configuration & Advanced Logging ---
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger("NLPAssist-Backend")

app = FastAPI(title="NLPAssist+ Local RAG Service")

# Enable CORS for React Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Global State ---
query_cache: Dict[str, Dict] = {}
is_embedding_ready = False
is_llm_ready = False

# 1. Initialize Embedding Model
logger.info("Initializing SentenceTransformer: all-MiniLM-L6-v2...")
try:
    embed_model = SentenceTransformer('all-MiniLM-L6-v2')
    is_embedding_ready = True
    logger.info("Embedding model loaded successfully.")
except Exception as e:
    logger.error(f"Failed to load embedding model: {e}")
    embed_model = None

# 2. Initialize Local LLM (TinyLlama)
logger.info("Initializing Local LLM: TinyLlama-1.1B-Chat-v1.0 (First run will download weights)...")
try:
    generator = pipeline(
        "text-generation", 
        model="TinyLlama/TinyLlama-1.1B-Chat-v1.0", 
        torch_dtype=torch.float32, 
        device=-1 
    )
    is_llm_ready = True
    logger.info("Local LLM loaded successfully.")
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
    cached: bool = False

# --- Local Vector Store ---
class VectorStore:
    def __init__(self):
        self.chunks = []
        self.embeddings = []

    def add_document(self, doc_id: str, title: str, content: str):
        if not is_embedding_ready:
            return 0
        start_time = time.time()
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
        
        texts = [c["text"] for c in new_chunks]
        embeddings = embed_model.encode(texts)
        
        self.chunks.extend(new_chunks)
        if len(self.embeddings) == 0:
            self.embeddings = embeddings
        else:
            self.embeddings = np.vstack([self.embeddings, embeddings])
        
        logger.info(f"Ingested '{title}': {len(new_chunks)} chunks in {time.time() - start_time:.2f}s")
        return len(new_chunks)

    def search(self, query: str, k: int = 3) -> List[Source]:
        if not self.chunks or not is_embedding_ready:
            return []
            
        query_vec = embed_model.encode([query])[0]
        norm_query = query_vec / (np.linalg.norm(query_vec) + 1e-9)
        norm_embeddings = self.embeddings / (np.linalg.norm(self.embeddings, axis=1, keepdims=True) + 1e-9)
        
        similarities = np.dot(norm_embeddings, norm_query)
        top_indices = np.argsort(similarities)[-k:][::-1]
        
        return [Source(
            id=self.chunks[idx]["id"],
            docTitle=self.chunks[idx]["docTitle"],
            snippet=self.chunks[idx]["text"],
            score=float(similarities[idx])
        ) for idx in top_indices]

vector_store = VectorStore()

# --- API Endpoints ---

@app.post("/api/ingest")
async def ingest_document(doc: DocumentIn):
    if not is_embedding_ready:
        raise HTTPException(status_code=503, detail="Embedding model still loading...")
    num_chunks = vector_store.add_document(doc.id, doc.title, doc.content)
    return {"status": "success", "chunks": num_chunks}

@app.post("/api/ask", response_model=QueryResponse)
async def ask_question(payload: QueryIn):
    query = payload.query.strip().lower()
    
    if query in query_cache:
        return QueryResponse(**query_cache[query], cached=True)

    if not is_llm_ready:
         raise HTTPException(status_code=503, detail="Local LLM weights still loading. Please wait.")
         
    sources = vector_store.search(payload.query)
    
    if not sources:
        return QueryResponse(answer="No context found locally.", sources=[], confidence=0.0)

    context_text = "\n".join([f"Source: {s.snippet}" for s in sources])
    prompt = f"<|system|>\nYou are a local AI for IQRA University. Answer concisely.\nCONTEXT:\n{context_text}<|user|>\n{payload.query}<|assistant|>\n"
    
    try:
        outputs = generator(prompt, max_new_tokens=150, temperature=0.2)
        answer = outputs[0]["generated_text"].split("<|assistant|>\n")[-1].strip()
        confidence = sum([s.score for s in sources]) / len(sources)
        
        result = {"answer": answer, "sources": sources, "confidence": confidence}
        query_cache[query] = result
        return QueryResponse(**result, cached=False)
    except Exception as e:
        logger.error(f"Generation error: {e}")
        raise HTTPException(status_code=500, detail="Inference failed.")

@app.get("/api/health")
async def health():
    return {
        "status": "online", 
        "ready": is_embedding_ready and is_llm_ready,
        "llm_status": "Ready" if is_llm_ready else "Downloading Weights...",
        "embed_status": "Ready" if is_embedding_ready else "Initializing...",
        "device": "CPU",
        "cache_size": len(query_cache)
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
