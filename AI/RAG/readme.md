# RAG(Retrieval-Augmented Generation)生成式检索增强
- 大模型维了一个高维空间，在高维空间中存放的是向量
- 本地知识库：向量数据库，将自然语言文本转为向量，存储在数据库中，然后用户的问题也要处理成向量，做向量的相似度计算（余弦相似度，欧氏距离等指标），找到相似的向量，作为答案

- 模型的上下文窗口限制：
messages:[{"role":"user","content":"问题1"}]
messages:[{"role":"user","content":"问题1"}，{"role":"assistant","content":"回答1"}]
messages:[{"role":"user","content":"问题1"}，{"role":"assistant","content":"回答1"},{"role":"user","content":"问题2"}]
......



## 训练
1. 全量训练
2. 增量训练（微调）


# ollama
1. 通过http请求调用ollama模型
2. 要将ollama的各种功能发挥出来，需要使用ollama的sdk


# vectra
- 一个

