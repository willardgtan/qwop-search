"""Retrains one of Wesley Liao's agents on fast races, while keeping it close to the original.

Usage: python train/finetune.py [epochs]    (needs PyTorch and train/examples.json; writes brains/new.json)
"""
import json
import sys

import numpy as np
import torch

EPOCHS = int(sys.argv[1]) if len(sys.argv) > 1 else 8
SOFTNESS = 0.3
BASE = 'brains/a.json'  # Wesley's agent after 500,000 training steps
torch.manual_seed(0)

base = json.load(open(BASE))
races = json.load(open('train/examples.json'))


class Agent(torch.nn.Module):
    """Same shape as the original: 71 inputs, 256 and 128 units with layer normalisation, 11 actions."""

    def __init__(self):
        super().__init__()
        nn = torch.nn
        self.linear = nn.ModuleList([nn.Linear(71, 256), nn.Linear(256, 128), nn.Linear(128, 11)])
        self.norm = nn.ModuleList([nn.LayerNorm(256, eps=1e-12), nn.LayerNorm(128, eps=1e-12)])
        with torch.no_grad():
            for i, layer in enumerate(base['action_value']):
                self.linear[i].weight.copy_(torch.tensor(layer[0]))
                self.linear[i].bias.copy_(torch.tensor(layer[1]))
                if i < 2:
                    self.norm[i].weight.copy_(torch.tensor(layer[2]))
                    self.norm[i].bias.copy_(torch.tensor(layer[3]))

    def forward(self, x):
        for i in range(2):
            x = torch.relu(self.norm[i](self.linear[i](x)))
        return self.linear[2](x)


# Q+W acts like Q and O+P like O, so their probabilities are added together.
merge = torch.zeros(11, 11)
for i, same_as in enumerate([3, 1, 2, 3, 4, 5, 6, 8, 8, 9, 10]):
    merge[i, same_as] = 1


def probabilities(agent, x):
    return (torch.softmax(agent(x) / SOFTNESS, 1) @ merge).clamp_min(1e-7)


def tensors(some):
    x = torch.tensor(np.concatenate([r['inputs'] for r in some]), dtype=torch.float32)
    return x, torch.tensor(np.concatenate([r['actions'] for r in some]))


held_out = races[::7] if len(races) >= 7 else []
train = [r for r in races if r not in held_out]
x, y = tensors(train)
original, agent = Agent().eval(), Agent()
optimiser = torch.optim.AdamW(agent.parameters(), lr=2e-4, weight_decay=1e-3)


def report(name, which):
    line = f'{name}: agrees with the races {(probabilities(which, x).argmax(1) == y).float().mean():.1%}'
    if held_out:
        hx, hy = tensors(held_out)
        line += f', held-out races {(probabilities(which, hx).argmax(1) == hy).float().mean():.1%}'
    print(line)


report('original', original)
for epoch in range(EPOCHS):
    for ids in torch.randperm(len(x)).split(256):
        noisy = x[ids] + torch.randn(len(ids), 71) * 0.01 * x.std(0)
        p = probabilities(agent, noisy)
        with torch.no_grad():
            q = probabilities(original, noisy)
        imitate = -p.gather(1, y[ids, None])[:, 0].log().mean()
        stay_close = (q * (q.log() - p.log())).sum(1).mean()
        loss = imitate + 0.3 * stay_close
        optimiser.zero_grad()
        loss.backward()
        optimiser.step()
report('retrained', agent)

for i in range(3):
    layer = [agent.linear[i].weight.tolist(), agent.linear[i].bias.tolist()]
    if i < 2:
        layer += [agent.norm[i].weight.tolist(), agent.norm[i].bias.tolist()]
    base['action_value'][i] = layer
json.dump(base, open('brains/new.json', 'w'))
print('Saved brains/new.json')
