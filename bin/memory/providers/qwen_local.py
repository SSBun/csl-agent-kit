"""Optional local Qwen3 inference. No downloads, no remote code, no text logs."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import socketserver
import time
from importlib.metadata import version
from http.server import BaseHTTPRequestHandler

os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['TOKENIZERS_PARALLELISM'] = 'false'
import torch
from transformers import AutoModel, AutoModelForCausalLM, AutoTokenizer

TASK = 'Retrieve engineering memories that directly help answer the query, including applicable decisions, facts and verified solutions.'
PREFIX = '<|im_start|>system\nJudge whether the Document meets the requirements based on the Query and the Instruct provided. Note that the answer can only be "yes" or "no".<|im_end|>\n<|im_start|>user\n'
SUFFIX = '<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n'


def fingerprint(folder):
    digest = hashlib.sha256(b'qwen3-mean-free-last-v1-1024')
    for file in sorted(Path(folder).iterdir()):
        if file.suffix in ('.safetensors', '.json', '.txt'):
            digest.update(file.name.encode())
            with file.open('rb') as stream:
                while chunk := stream.read(1024 * 1024):
                    digest.update(chunk)
    return digest.hexdigest()


class Models:
    def __init__(self, args):
        self.device = args.device
        self.model = fingerprint(args.embedding)
        self.tokenizer, self.encoder = self.load(args.embedding, AutoModel)
        self.reranker = self.load(args.reranker, AutoModelForCausalLM) if args.reranker else None

    def load(self, folder, cls):
        tokenizer = AutoTokenizer.from_pretrained(folder, local_files_only=True, padding_side='left')
        model = cls.from_pretrained(folder, local_files_only=True, use_safetensors=True,
                                    dtype=torch.float32 if self.device == 'cpu' else torch.float16)
        return tokenizer, model.eval().to(self.device)

    @torch.inference_mode()
    def forward(self, op, texts, query):
        if op in ('documents', 'query', 'queries'):
            if op in ('query', 'queries'):
                texts = [f'Instruct: {TASK}\nQuery: {item}' for item in texts]
            batch = self.tokenizer(texts, padding=True, truncation=True, max_length=1024, return_tensors='pt').to(self.device)
            last = self.encoder(**batch, use_cache=False).last_hidden_state[:, -1].float()
            return torch.nn.functional.normalize(last, dim=1).cpu().tolist()
        if op != 'rerank' or not self.reranker:
            raise ValueError('No reranker')
        tokenizer, model = self.reranker
        suffix = tokenizer.encode(SUFFIX, add_special_tokens=False)
        # Reserve the classifier suffix even when a document is truncated.
        prompts = [f'{PREFIX}<Instruct>: {TASK}\n<Query>: {query}\n<Document>: {doc}' for doc in texts]
        ids = tokenizer(prompts, truncation=True, max_length=1536-len(suffix), add_special_tokens=False)['input_ids']
        batch = tokenizer.pad({'input_ids': [x+suffix for x in ids]}, padding=True, return_tensors='pt').to(self.device)
        logits = model(**batch, use_cache=False, logits_to_keep=1).logits[:, -1].float()
        pair = logits[:, tokenizer.convert_tokens_to_ids(['no', 'yes'])]
        return pair.softmax(dim=1)[:, 1].cpu().tolist()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def setup(self):
        self.request.settimeout(10)
        super().setup()

    def do_GET(self):
        if self.path != '/status':
            self.send_error(404)
            return
        models = self.server.models
        payload = json.dumps({
            'pid': os.getpid(), 'device': models.device, 'model': models.model,
            'torch': str(torch.__version__), 'transformers': version('transformers'),
            'reranker': models.reranker is not None,
            'idleForSeconds': round(time.monotonic() - self.server.last_use, 2),
            'mpsAllocatedBytes': torch.mps.current_allocated_memory() if models.device == 'mps' else None,
        }).encode()
        self.send_response(200)
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self):
        try:
            length = int(self.headers['Content-Length'])
            if self.path != '/infer' or not 0 < length <= 4_194_304:
                raise ValueError()
            data = json.loads(self.rfile.read(length))
            op, texts = data['op'], data.get('texts', [])
            if op == 'query':
                texts = [data['query']]
            if not 1 <= len(texts) <= 32:
                raise ValueError()
            values = []
            for i in range(0, len(texts), 4):
                values.extend(self.server.models.forward(op, texts[i:i+4], data.get('query')))
            self.server.last_use = time.monotonic()
            payload = json.dumps({'model': self.server.models.model, 'values': values}, allow_nan=False).encode()
        except Exception as exc:
            print(type(exc).__name__, flush=True)
            self.send_error(503)
            return
        self.send_response(200)
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--embedding', required=True)
    parser.add_argument('--reranker')
    parser.add_argument('--idle-seconds', type=int, default=0)
    parser.add_argument('--socket', required=True)
    parser.add_argument('--device', default='mps' if torch.backends.mps.is_available() else 'cpu')
    args = parser.parse_args()
    os.umask(0o077)
    models = Models(args)
    with socketserver.UnixStreamServer(args.socket, Handler) as server:
        server.models = models
        try:
            print('Ready', args.device, models.model, flush=True)
            server.last_use = time.monotonic()
            if args.idle_seconds:
                server.timeout = 0.25
                while time.monotonic() - server.last_use < args.idle_seconds:
                    server.handle_request()
            else:
                server.serve_forever()
        finally:
            os.unlink(args.socket)
