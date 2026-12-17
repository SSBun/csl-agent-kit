import sys, time, json, resource
from pathlib import Path
start = time.perf_counter()
arm, data, dest = sys.argv[1:]
plan = json.loads(Path(data).read_text())
if arm == 'mlx':
    import mlx.core as mx
    from mlx_embeddings import load
    model, _ = load('./hf')
    device = str(mx.default_device())
    def encode(ids, mask):
        return model(mx.array(ids), attention_mask=mx.array(mask)).text_embeds.astype(mx.float32).tolist()
else:
    assert arm == 'torch'
    import torch
    from transformers import AutoModel
    model = AutoModel.from_pretrained('./hf', local_files_only=True, dtype=torch.float16).eval().to('mps')
    device = 'mps'
    @torch.inference_mode()
    def encode(ids, mask):
        result = model(input_ids=torch.tensor(ids,device=device), attention_mask=torch.tensor(mask,device=device),use_cache=False)
        return result.last_hidden_state[:, -1].float().cpu().tolist()
loaded = time.perf_counter()
with open(dest,'x') as out:
    for name, batch in plan:
        begin = time.perf_counter()
        n = max(map(len, batch))
        ids = [[151643]*(n-len(x))+x for x in batch]
        mask = [[0]*(n-len(x))+[1]*len(x) for x in batch]
        vectors = encode(ids,mask)
        end = time.perf_counter()
        record = dict(name=name,ms=(end-begin)*1000,rss=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
        if name=='cold': record.update(device=device,load=(loaded-start)*1000)
        if name.startswith('quality'): record.update(vectors=vectors)
        if arm=='mlx': record.update(gpu=mx.get_peak_memory())
        print(json.dumps(record,allow_nan=False),file=out,flush=True)
