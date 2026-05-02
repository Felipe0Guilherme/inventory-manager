import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, StatusBar, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, Animated,
} from 'react-native';
import axios from 'axios';

// ─── CONFIGURAÇÃO ──────────────────────────────────────────────
const WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbyFX8g4uObWszKY5pQjaCw8d-ob43c1LO04VEYFTNtiMHpr_2udJjNdfczTK9TyNqT4/exec';

const CATEGORIAS = [
  'Eletrônicos','Roupas e Acessórios','Alimentos e Bebidas',
  'Casa e Decoração','Esporte e Lazer','Beleza e Saúde',
  'Ferramentas','Brinquedos','Automotivo','Outros',
];

const UNIDADES = ['UN','KG','G','L','ML','M','CM','CX','PC','PAR'];

const INITIAL_FORM = {
  nomeProduto: '', codigoBarras: '', categoria: '', unidadeMedida: 'UN',
  precoCusto: '', precoVenda: '', quantidadeEstoque: '',
  estoqueMinimo: '', estoqueMaximo: '', fornecedor: '',
  custoFixoRateio: '', taxaImposto: '', taxaCartao: '',
  linkImagem: '', observacoes: '',
};

// ─── SEÇÕES DO FORMULÁRIO ──────────────────────────────────────
const SECOES = [
  { id: 'basico',     label: 'Identificação',  icon: '📦' },
  { id: 'precos',     label: 'Preços',          icon: '💰' },
  { id: 'estoque',    label: 'Estoque',         icon: '📊' },
  { id: 'financeiro', label: 'Financeiro',      icon: '📈' },
  { id: 'extras',     label: 'Extras',          icon: '⚙️'  },
];

export default function App() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [secaoAtiva, setSecaoAtiva] = useState('basico');
  const [categoriaOpen, setCategoriaOpen] = useState(false);
  const [unidadeOpen, setUnidadeOpen] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const updateField = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
  };

  const mudarSecao = (id) => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 0, duration: 120, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
    setTimeout(() => setSecaoAtiva(id), 120);
    setCategoriaOpen(false);
    setUnidadeOpen(false);
  };

  const validate = () => {
    const e = {};
    if (!form.nomeProduto.trim()) e.nomeProduto = 'Nome obrigatório';
    if (!form.categoria) e.categoria = 'Selecione uma categoria';
    if (!form.precoCusto.trim() || isNaN(parseFloat(form.precoCusto.replace(',','.')))) e.precoCusto = 'Valor inválido';
    if (!form.precoVenda.trim() || isNaN(parseFloat(form.precoVenda.replace(',','.')))) e.precoVenda = 'Valor inválido';
    if (!form.quantidadeEstoque.trim() || isNaN(parseInt(form.quantidadeEstoque))) e.quantidadeEstoque = 'Quantidade inválida';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const calcularMetricas = () => {
    const custo   = parseFloat(form.precoCusto.replace(',','.')) || 0;
    const venda   = parseFloat(form.precoVenda.replace(',','.')) || 0;
    const qtd     = parseInt(form.quantidadeEstoque) || 0;
    const imposto = parseFloat(form.taxaImposto.replace(',','.')) || 0;
    const cartao  = parseFloat(form.taxaCartao.replace(',','.')) || 0;
    const fixo    = parseFloat(form.custoFixoRateio.replace(',','.')) || 0;

    const custoTotal       = custo + fixo;
    const deducoes         = venda * ((imposto + cartao) / 100);
    const lucroLiquido     = venda - custoTotal - deducoes;
    const margemBruta      = custo > 0 ? (((venda - custo) / custo) * 100) : 0;
    const margemLiquida    = venda > 0 ? ((lucroLiquido / venda) * 100) : 0;
    const markup           = custo > 0 ? ((venda / custo) - 1) * 100 : 0;
    const valorTotalEstoque = venda * qtd;
    const custoTotalEstoque = custo * qtd;
    const gmroi            = custoTotalEstoque > 0 ? ((venda - custo) * qtd / custoTotalEstoque) : 0;
    const breakEven        = lucroLiquido > 0 ? Math.ceil(fixo / lucroLiquido) : 0;

    return {
      margemBruta:       parseFloat(margemBruta.toFixed(2)),
      margemLiquida:     parseFloat(margemLiquida.toFixed(2)),
      markup:            parseFloat(markup.toFixed(2)),
      lucroLiquido:      parseFloat(lucroLiquido.toFixed(2)),
      valorTotalEstoque: parseFloat(valorTotalEstoque.toFixed(2)),
      custoTotalEstoque: parseFloat(custoTotalEstoque.toFixed(2)),
      gmroi:             parseFloat(gmroi.toFixed(4)),
      breakEven,
    };
  };

  const handleSubmit = async () => {
    if (!validate()) {
      Alert.alert('⚠️ Campos inválidos', 'Verifique os campos obrigatórios nas abas Identificação, Preços e Estoque.');
      return;
    }
    const metricas = calcularMetricas();
    const payload = {
      // Identificação
      nomeProduto:        form.nomeProduto.trim(),
      codigoBarras:       form.codigoBarras.trim(),
      categoria:          form.categoria,
      unidadeMedida:      form.unidadeMedida,
      fornecedor:         form.fornecedor.trim(),
      // Preços
      precoCusto:         parseFloat(form.precoCusto.replace(',','.')),
      precoVenda:         parseFloat(form.precoVenda.replace(',','.')),
      taxaImposto:        parseFloat(form.taxaImposto.replace(',','.')) || 0,
      taxaCartao:         parseFloat(form.taxaCartao.replace(',','.')) || 0,
      custoFixoRateio:    parseFloat(form.custoFixoRateio.replace(',','.')) || 0,
      // Estoque
      quantidadeEstoque:  parseInt(form.quantidadeEstoque),
      estoqueMinimo:      parseInt(form.estoqueMinimo) || 0,
      estoqueMaximo:      parseInt(form.estoqueMaximo) || 0,
      // Métricas calculadas
      margemBruta:        metricas.margemBruta,
      margemLiquida:      metricas.margemLiquida,
      markup:             metricas.markup,
      lucroLiquido:       metricas.lucroLiquido,
      valorTotalEstoque:  metricas.valorTotalEstoque,
      custoTotalEstoque:  metricas.custoTotalEstoque,
      gmroi:              metricas.gmroi,
      breakEven:          metricas.breakEven,
      // Status automático
      statusEstoque:      calcularStatusEstoque(),
      // Extras
      linkImagem:         form.linkImagem.trim(),
      observacoes:        form.observacoes.trim(),
      dataCadastro:       new Date().toISOString(),
    };

    setLoading(true);
    try {
      await fetch(WEBHOOK_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(payload),
      });
      Alert.alert(
        '✅ Produto Cadastrado!',
        `"${payload.nomeProduto}" cadastrado.\n\nMargem Líquida: ${metricas.margemLiquida.toFixed(1)}%\nGMROI: ${metricas.gmroi.toFixed(2)}x\nBreak-even: ${metricas.breakEven} un.`,
        [{ text: 'Novo Produto', onPress: () => { setForm(INITIAL_FORM); setSecaoAtiva('basico'); } }]
      );
    } catch (error) {
      Alert.alert('❌ Erro ao Enviar', error.message);
    } finally {
      setLoading(false);
    }
  };

  const calcularStatusEstoque = () => {
    const qtd = parseInt(form.quantidadeEstoque) || 0;
    const min = parseInt(form.estoqueMinimo) || 0;
    const max = parseInt(form.estoqueMaximo) || 0;
    if (min > 0 && qtd <= min) return 'CRÍTICO';
    if (max > 0 && qtd >= max) return 'EXCESSO';
    if (min > 0 && qtd <= min * 1.5) return 'ALERTA';
    return 'NORMAL';
  };

  const metricas = calcularMetricas();

  return (
    <View style={S.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={S.header}>
        <View style={S.headerLeft}>
          <Text style={S.headerLabel}>GESTÃO DE ESTOQUE v2</Text>
          <Text style={S.headerTitle}>Novo Produto</Text>
        </View>
        {form.nomeProduto ? (
          <View style={S.headerBadge}>
            <Text style={S.headerBadgeText} numberOfLines={1}>{form.nomeProduto}</Text>
          </View>
        ) : null}
      </View>

      {/* Tabs de seção */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={S.tabsScroll} contentContainerStyle={S.tabs}>
        {SECOES.map(s => (
          <TouchableOpacity
            key={s.id}
            style={[S.tab, secaoAtiva === s.id && S.tabAtiva]}
            onPress={() => mudarSecao(s.id)}
          >
            <Text style={S.tabIcon}>{s.icon}</Text>
            <Text style={[S.tabLabel, secaoAtiva === s.id && S.tabLabelAtiva]}>{s.label}</Text>
            {['nomeProduto','categoria'].some(k => errors[k]) && s.id === 'basico' && <View style={S.tabDot}/>}
            {['precoCusto','precoVenda'].some(k => errors[k]) && s.id === 'precos' && <View style={S.tabDot}/>}
            {errors.quantidadeEstoque && s.id === 'estoque' && <View style={S.tabDot}/>}
          </TouchableOpacity>
        ))}
      </ScrollView>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={S.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View style={[S.card, { opacity: fadeAnim }]}>

            {/* ── SEÇÃO: IDENTIFICAÇÃO ── */}
            {secaoAtiva === 'basico' && (
              <View>
                <SectionTitle title="Identificação do Produto" />
                <Field label="Nome do Produto" required error={errors.nomeProduto}>
                  <TextInput style={[S.input, errors.nomeProduto && S.inputError]}
                    placeholder="Ex: Camiseta Polo Masculina P" placeholderTextColor={C.placeholder}
                    value={form.nomeProduto} onChangeText={v => updateField('nomeProduto', v)} />
                </Field>
                <Field label="Código de Barras / SKU">
                  <TextInput style={S.input} placeholder="Ex: 7891234567890" placeholderTextColor={C.placeholder}
                    value={form.codigoBarras} onChangeText={v => updateField('codigoBarras', v)} keyboardType="numeric" />
                  <Text style={S.hint}>Digite manualmente ou use um leitor externo</Text>
                </Field>
                <Field label="Categoria" required error={errors.categoria}>
                  <Dropdown value={form.categoria} placeholder="Selecione uma categoria"
                    options={CATEGORIAS} open={categoriaOpen}
                    onToggle={() => { setCategoriaOpen(!categoriaOpen); setUnidadeOpen(false); }}
                    onSelect={v => { updateField('categoria', v); setCategoriaOpen(false); }}
                    error={!!errors.categoria} />
                </Field>
                <View style={S.row}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Field label="Unidade">
                      <Dropdown value={form.unidadeMedida} placeholder="UN"
                        options={UNIDADES} open={unidadeOpen}
                        onToggle={() => { setUnidadeOpen(!unidadeOpen); setCategoriaOpen(false); }}
                        onSelect={v => { updateField('unidadeMedida', v); setUnidadeOpen(false); }} />
                    </Field>
                  </View>
                  <View style={{ flex: 2 }}>
                    <Field label="Fornecedor">
                      <TextInput style={S.input} placeholder="Nome do fornecedor" placeholderTextColor={C.placeholder}
                        value={form.fornecedor} onChangeText={v => updateField('fornecedor', v)} />
                    </Field>
                  </View>
                </View>
              </View>
            )}

            {/* ── SEÇÃO: PREÇOS ── */}
            {secaoAtiva === 'precos' && (
              <View>
                <SectionTitle title="Precificação Inteligente" />
                <View style={S.row}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Field label="Preço de Custo (R$)" required error={errors.precoCusto}>
                      <TextInput style={[S.input, errors.precoCusto && S.inputError]}
                        placeholder="0,00" placeholderTextColor={C.placeholder}
                        value={form.precoCusto} onChangeText={v => updateField('precoCusto', v)} keyboardType="decimal-pad" />
                    </Field>
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Field label="Preço de Venda (R$)" required error={errors.precoVenda}>
                      <TextInput style={[S.input, errors.precoVenda && S.inputError]}
                        placeholder="0,00" placeholderTextColor={C.placeholder}
                        value={form.precoVenda} onChangeText={v => updateField('precoVenda', v)} keyboardType="decimal-pad" />
                    </Field>
                  </View>
                </View>
                <View style={S.row}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Field label="Imposto (%)">
                      <TextInput style={S.input} placeholder="0,00" placeholderTextColor={C.placeholder}
                        value={form.taxaImposto} onChangeText={v => updateField('taxaImposto', v)} keyboardType="decimal-pad" />
                    </Field>
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Field label="Taxa Cartão (%)">
                      <TextInput style={S.input} placeholder="0,00" placeholderTextColor={C.placeholder}
                        value={form.taxaCartao} onChangeText={v => updateField('taxaCartao', v)} keyboardType="decimal-pad" />
                    </Field>
                  </View>
                </View>
                <Field label="Custo Fixo Rateado (R$)">
                  <TextInput style={S.input} placeholder="Aluguel, energia, etc. por unidade"
                    placeholderTextColor={C.placeholder}
                    value={form.custoFixoRateio} onChangeText={v => updateField('custoFixoRateio', v)} keyboardType="decimal-pad" />
                  <Text style={S.hint}>Divida seus custos fixos mensais pelo total de produtos vendidos</Text>
                </Field>

                {/* Preview de métricas */}
                {form.precoCusto && form.precoVenda && (
                  <View style={S.metricasBox}>
                    <Text style={S.metricasTitle}>📊 Análise de Precificação</Text>
                    <View style={S.metricasGrid}>
                      <MetricaItem label="Margem Bruta" value={`${metricas.margemBruta.toFixed(1)}%`} cor={metricas.margemBruta > 0 ? C.green : C.red} />
                      <MetricaItem label="Margem Líquida" value={`${metricas.margemLiquida.toFixed(1)}%`} cor={metricas.margemLiquida > 0 ? C.green : C.red} />
                      <MetricaItem label="Markup" value={`${metricas.markup.toFixed(1)}%`} cor={C.accent} />
                      <MetricaItem label="Lucro/Un." value={`R$ ${metricas.lucroLiquido.toFixed(2)}`} cor={metricas.lucroLiquido > 0 ? C.green : C.red} />
                      <MetricaItem label="GMROI" value={`${metricas.gmroi.toFixed(2)}x`} cor={metricas.gmroi > 1 ? C.green : C.amber} />
                      <MetricaItem label="Break-even" value={`${metricas.breakEven} un.`} cor={C.amber} />
                    </View>
                    {metricas.margemLiquida < 10 && metricas.margemLiquida > 0 && (
                      <View style={S.alertaBox}>
                        <Text style={S.alertaText}>⚠️ Margem líquida abaixo de 10% — revise o preço ou reduza custos</Text>
                      </View>
                    )}
                    {metricas.margemLiquida <= 0 && (
                      <View style={[S.alertaBox, { borderColor: C.red, backgroundColor: 'rgba(255,77,106,0.08)' }]}>
                        <Text style={[S.alertaText, { color: C.red }]}>🚨 Preço de venda menor que os custos totais — PREJUÍZO!</Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}

            {/* ── SEÇÃO: ESTOQUE ── */}
            {secaoAtiva === 'estoque' && (
              <View>
                <SectionTitle title="Controle de Estoque" />
                <Field label="Quantidade Atual" required error={errors.quantidadeEstoque}>
                  <TextInput style={[S.input, errors.quantidadeEstoque && S.inputError]}
                    placeholder="Ex: 100" placeholderTextColor={C.placeholder}
                    value={form.quantidadeEstoque} onChangeText={v => updateField('quantidadeEstoque', v)} keyboardType="number-pad" />
                </Field>
                <View style={S.row}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Field label="Estoque Mínimo">
                      <TextInput style={S.input} placeholder="Ponto de alerta" placeholderTextColor={C.placeholder}
                        value={form.estoqueMinimo} onChangeText={v => updateField('estoqueMinimo', v)} keyboardType="number-pad" />
                    </Field>
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Field label="Estoque Máximo">
                      <TextInput style={S.input} placeholder="Capacidade máx." placeholderTextColor={C.placeholder}
                        value={form.estoqueMaximo} onChangeText={v => updateField('estoqueMaximo', v)} keyboardType="number-pad" />
                    </Field>
                  </View>
                </View>

                {/* Status do Estoque */}
                {form.quantidadeEstoque && (
                  <View style={S.estoqueStatusBox}>
                    <Text style={S.metricasTitle}>📦 Status do Estoque</Text>
                    <StatusEstoque
                      qtd={parseInt(form.quantidadeEstoque) || 0}
                      min={parseInt(form.estoqueMinimo) || 0}
                      max={parseInt(form.estoqueMaximo) || 0}
                      venda={parseFloat(form.precoVenda?.replace(',','.')) || 0}
                    />
                  </View>
                )}
              </View>
            )}

            {/* ── SEÇÃO: FINANCEIRO ── */}
            {secaoAtiva === 'financeiro' && (
              <View>
                <SectionTitle title="Análise Financeira" />
                {form.precoCusto && form.precoVenda && form.quantidadeEstoque ? (
                  <View>
                    <View style={S.financeiroCard}>
                      <Text style={S.financeiroLabel}>💎 Valor Total em Estoque</Text>
                      <Text style={[S.financeiroValue, { color: C.accent }]}>
                        R$ {metricas.valorTotalEstoque.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </Text>
                    </View>
                    <View style={S.financeiroCard}>
                      <Text style={S.financeiroLabel}>💸 Custo Total Investido</Text>
                      <Text style={[S.financeiroValue, { color: C.amber }]}>
                        R$ {metricas.custoTotalEstoque.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </Text>
                    </View>
                    <View style={S.financeiroCard}>
                      <Text style={S.financeiroLabel}>📈 Lucro Potencial Total</Text>
                      <Text style={[S.financeiroValue, { color: C.green }]}>
                        R$ {(metricas.lucroLiquido * (parseInt(form.quantidadeEstoque) || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </Text>
                    </View>
                    <View style={S.financeiroCard}>
                      <Text style={S.financeiroLabel}>🎯 GMROI (Retorno sobre Estoque)</Text>
                      <Text style={[S.financeiroValue, { color: metricas.gmroi >= 1 ? C.green : C.red }]}>
                        {metricas.gmroi.toFixed(2)}x
                      </Text>
                      <Text style={S.hint}>
                        {metricas.gmroi >= 2 ? '✅ Excelente — acima de 2x' :
                         metricas.gmroi >= 1 ? '🟡 Bom — entre 1x e 2x' : '🔴 Ruim — abaixo de 1x (prejuízo)'}
                      </Text>
                    </View>
                    <View style={S.financeiroCard}>
                      <Text style={S.financeiroLabel}>⚖️ Break-even (Ponto de Equilíbrio)</Text>
                      <Text style={[S.financeiroValue, { color: C.accent }]}>
                        {metricas.breakEven > 0 ? `${metricas.breakEven} unidades` : 'N/A'}
                      </Text>
                      <Text style={S.hint}>Mínimo a vender para cobrir custos fixos rateados</Text>
                    </View>
                  </View>
                ) : (
                  <View style={S.emptyFinanceiro}>
                    <Text style={S.emptyText}>💡 Preencha Preços e Estoque para ver a análise financeira completa</Text>
                  </View>
                )}
              </View>
            )}

            {/* ── SEÇÃO: EXTRAS ── */}
            {secaoAtiva === 'extras' && (
              <View>
                <SectionTitle title="Informações Extras" />
                <Field label="Link da Imagem">
                  <TextInput style={S.input} placeholder="https://exemplo.com/imagem.jpg"
                    placeholderTextColor={C.placeholder}
                    value={form.linkImagem} onChangeText={v => updateField('linkImagem', v)}
                    keyboardType="url" autoCapitalize="none" />
                </Field>
                <Field label="Observações">
                  <TextInput style={[S.input, { height: 90, textAlignVertical: 'top' }]}
                    placeholder="Notas sobre o produto, fornecedor, sazonalidade..."
                    placeholderTextColor={C.placeholder} multiline
                    value={form.observacoes} onChangeText={v => updateField('observacoes', v)} />
                </Field>
              </View>
            )}

          </Animated.View>

          {/* Barra de navegação entre seções */}
          <View style={S.navRow}>
            {SECOES.findIndex(s => s.id === secaoAtiva) > 0 && (
              <TouchableOpacity style={S.navBtn} onPress={() => {
                const idx = SECOES.findIndex(s => s.id === secaoAtiva);
                mudarSecao(SECOES[idx - 1].id);
              }}>
                <Text style={S.navBtnText}>← Anterior</Text>
              </TouchableOpacity>
            )}
            {SECOES.findIndex(s => s.id === secaoAtiva) < SECOES.length - 1 ? (
              <TouchableOpacity style={[S.navBtn, S.navBtnPrimary]} onPress={() => {
                const idx = SECOES.findIndex(s => s.id === secaoAtiva);
                mudarSecao(SECOES[idx + 1].id);
              }}>
                <Text style={[S.navBtnText, { color: '#fff' }]}>Próximo →</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[S.navBtn, S.navBtnSubmit, loading && S.buttonDisabled]}
                onPress={handleSubmit} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={[S.navBtnText, { color: '#fff', fontWeight: '700' }]}>✅ Cadastrar Produto</Text>}
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity onPress={() => { setForm(INITIAL_FORM); setSecaoAtiva('basico'); }} style={S.clearBtn}>
            <Text style={S.clearBtnText}>Limpar formulário</Text>
          </TouchableOpacity>
          <Text style={S.footer}>Inventory Manager v2 · Dados enviados para Google Sheets</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ─── Componentes auxiliares ────────────────────────────────────

function SectionTitle({ title }) {
  return <Text style={S.sectionTitle}>{title}</Text>;
}

function Field({ label, required, error, children }) {
  return (
    <View style={S.field}>
      <Text style={S.label}>{label}{required && <Text style={{ color: C.accent }}> *</Text>}</Text>
      {children}
      {error && <Text style={S.errorText}>{error}</Text>}
    </View>
  );
}

function Dropdown({ value, placeholder, options, open, onToggle, onSelect, error }) {
  return (
    <View>
      <TouchableOpacity style={[S.input, S.dropdownTrigger, error && S.inputError]} onPress={onToggle} activeOpacity={0.8}>
        <Text style={value ? S.dropdownValue : S.dropdownPlaceholder}>{value || placeholder}</Text>
        <Text style={S.dropdownArrow}>{open ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {open && (
        <View style={S.dropdownList}>
          {options.map((opt, i) => (
            <TouchableOpacity key={opt}
              style={[S.dropdownItem, i === options.length - 1 && S.dropdownItemLast, value === opt && S.dropdownItemActive]}
              onPress={() => onSelect(opt)}>
              <Text style={[S.dropdownItemText, value === opt && S.dropdownItemTextActive]}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

function MetricaItem({ label, value, cor }) {
  return (
    <View style={S.metricaItem}>
      <Text style={S.metricaLabel}>{label}</Text>
      <Text style={[S.metricaValue, { color: cor }]}>{value}</Text>
    </View>
  );
}

function StatusEstoque({ qtd, min, max, venda }) {
  const status = min > 0 && qtd <= min ? 'CRÍTICO' : max > 0 && qtd >= max ? 'EXCESSO' : min > 0 && qtd <= min * 1.5 ? 'ALERTA' : 'NORMAL';
  const cores = { CRÍTICO: C.red, ALERTA: C.amber, NORMAL: C.green, EXCESSO: C.accent };
  const mensagens = {
    CRÍTICO: `⛔ Estoque crítico! Abaixo do mínimo (${min} un.)`,
    ALERTA: `⚠️ Atenção: próximo do estoque mínimo`,
    NORMAL: `✅ Estoque dentro do nível ideal`,
    EXCESSO: `📦 Excesso de estoque — considere promoção`,
  };
  const valorTotal = venda * qtd;
  return (
    <View>
      <View style={[S.statusBadge, { borderColor: cores[status], backgroundColor: `${cores[status]}15` }]}>
        <Text style={[S.statusText, { color: cores[status] }]}>{status}</Text>
        <Text style={[S.statusMsg, { color: cores[status] }]}>{mensagens[status]}</Text>
      </View>
      {valorTotal > 0 && (
        <Text style={S.hint}>Valor em estoque: R$ {valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</Text>
      )}
    </View>
  );
}

// ─── Cores ────────────────────────────────────────────────────
const C = {
  bg: '#0D0F14', card: '#161B27', border: '#252D3D',
  accent: '#3D7BFF', accentDark: '#1A3A8F',
  text: '#E8EDF5', textMuted: '#8896AB', placeholder: '#3D4D63',
  red: '#FF4D6A', green: '#2ECC71', amber: '#F39C12',
};

// ─── Estilos ──────────────────────────────────────────────────
const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: Platform.OS === 'ios' ? 56 : 44, paddingBottom: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: C.border },
  headerLeft: {},
  headerLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 3, color: C.accent },
  headerTitle: { fontSize: 26, fontWeight: '800', color: C.text, marginTop: 2 },
  headerBadge: { backgroundColor: C.accentDark, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, maxWidth: 140 },
  headerBadgeText: { fontSize: 11, color: '#85B7EB', fontWeight: '500' },
  tabsScroll: { borderBottomWidth: 1, borderBottomColor: C.border, maxHeight: 56 },
tabs: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 8, gap: 8, alignItems: 'center' },
tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, position: 'relative' },
  tabAtiva: { backgroundColor: C.accentDark, borderColor: C.accent },
  tabIcon: { fontSize: 14 },
  tabLabel: { fontSize: 12, color: C.textMuted, fontWeight: '500' },
  tabLabelAtiva: { color: '#85B7EB' },
  tabDot: { position: 'absolute', top: 4, right: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: C.red },
  scroll: { padding: 16, paddingBottom: 48 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: C.border, marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  field: { marginBottom: 16 },
  label: { fontSize: 11, fontWeight: '600', color: C.textMuted, marginBottom: 7, letterSpacing: 0.5, textTransform: 'uppercase' },
  input: { backgroundColor: C.bg, borderWidth: 1.5, borderColor: C.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: C.text },
  inputError: { borderColor: C.red },
  errorText: { color: C.red, fontSize: 11, marginTop: 4, fontWeight: '500' },
  hint: { fontSize: 11, color: C.textMuted, marginTop: 5, fontStyle: 'italic' },
  row: { flexDirection: 'row' },
  dropdownTrigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dropdownValue: { color: C.text, fontSize: 15 },
  dropdownPlaceholder: { color: C.placeholder, fontSize: 15 },
  dropdownArrow: { color: C.textMuted, fontSize: 11 },
  dropdownList: { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.accent, borderRadius: 12, marginTop: 4, overflow: 'hidden', zIndex: 999 },
  dropdownItem: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  dropdownItemLast: { borderBottomWidth: 0 },
  dropdownItemActive: { backgroundColor: C.accentDark },
  dropdownItemText: { color: C.textMuted, fontSize: 14 },
  dropdownItemTextActive: { color: C.text, fontWeight: '600' },
  metricasBox: { backgroundColor: C.bg, borderRadius: 14, padding: 16, marginTop: 4, borderWidth: 1, borderColor: C.border },
  metricasTitle: { fontSize: 12, fontWeight: '700', color: C.textMuted, letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase' },
  metricasGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricaItem: { backgroundColor: C.card, borderRadius: 10, padding: 12, width: '31%', borderWidth: 1, borderColor: C.border },
  metricaLabel: { fontSize: 10, color: C.textMuted, marginBottom: 4 },
  metricaValue: { fontSize: 16, fontWeight: '700' },
  alertaBox: { marginTop: 10, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: C.amber, backgroundColor: 'rgba(243,156,18,0.08)' },
  alertaText: { fontSize: 12, color: C.amber, fontWeight: '500' },
  estoqueStatusBox: { backgroundColor: C.bg, borderRadius: 14, padding: 16, marginTop: 4, borderWidth: 1, borderColor: C.border },
  statusBadge: { borderRadius: 10, padding: 12, borderWidth: 1, marginBottom: 8 },
  statusText: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  statusMsg: { fontSize: 12, fontWeight: '500' },
  financeiroCard: { backgroundColor: C.bg, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  financeiroLabel: { fontSize: 12, color: C.textMuted, marginBottom: 6 },
  financeiroValue: { fontSize: 28, fontWeight: '800' },
  emptyFinanceiro: { backgroundColor: C.bg, borderRadius: 14, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: C.border, borderStyle: 'dashed' },
  emptyText: { color: C.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
  navBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  navBtnPrimary: { backgroundColor: C.accentDark, borderColor: C.accent },
  navBtnSubmit: { backgroundColor: C.accent, borderColor: C.accent },
  navBtnText: { fontSize: 14, fontWeight: '600', color: C.textMuted },
  buttonDisabled: { opacity: 0.6 },
  clearBtn: { alignItems: 'center', paddingVertical: 8 },
  clearBtnText: { color: C.textMuted, fontSize: 12 },
  footer: { textAlign: 'center', color: C.placeholder, fontSize: 11, marginTop: 8, letterSpacing: 0.3 },
});
