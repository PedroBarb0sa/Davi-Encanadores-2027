

## Adendo — redesign brutalista premium

A nova versão troca completamente a linguagem visual, sem trocar a lógica: preto carvão, branco mineral e vermelho Davi; hero cinematográfico com recortes e selo de atendimento; navegação escura; cards técnicos em alto contraste; diferenciais em vermelho; galeria em mosaico editorial; avaliações simplificadas; CTA final em preto; animações de entrada/hover com respeito a `prefers-reduced-motion`. A implementação usa `client/src/redesign.css` importado depois do CSS base, reduzindo risco de regressão funcional em APIs, banco, painel, WhatsApp e modais.
