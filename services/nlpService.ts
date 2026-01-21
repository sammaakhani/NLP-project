
/**
 * LOCAL NLP SERVICE DEPRECATED
 * 
 * Logic moved to Python Backend (main.py).
 * The frontend uses fetch() to communicate with the FastAPI server.
 */
export async function generateLocalResponse() {
  return {
    answer: "Service offline. Please connect to the Python backend.",
    confidence: 0,
    sources: []
  };
}
