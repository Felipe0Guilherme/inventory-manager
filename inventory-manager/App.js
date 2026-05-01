import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import axios from 'axios';

// ─── CONFIGURAÇÃO: cole sua URL do Google Apps Script aqui ───
const WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbwOTsuEEeb2iAoqvJmM_acNnkdejVgGOqEp88DzLb9uyHT3E3oesUaRnYFUGVgd6LuAfA/exec';

const CATEGORIAS = [
  'Eletrônicos',
  'Roupas e Acessórios',
  'Alimentos e Bebidas',
  'Casa e Decoração',
  'Esporte e Lazer',
  'Beleza e Saúde',
  'Ferramentas',
  'Brinquedos',
  'Automotivo',
  'Outros',
];

const INITIAL_FORM = {
  nomeProduto: '',
  categoria: '',
  precoCusto: '',
  precoVenda: '',
  quantidadeEstoque: '',
  linkImagem: '',
};

export default function App() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [categoriaOpen, setCategoriaOpen] = useState(false);

  const updateField = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!form.nomeProduto.trim()) newErrors.nomeProduto = 'Nome é obrigatório';
    if (!form.categoria) newErrors.categoria = 'Selecione uma categoria';
    if (!form.precoCusto.trim()) {
      newErrors.precoCusto = 'Preço de custo é obrigatório';
    } else if (isNaN(parseFloat(form.precoCusto.replace(',', '.')))) {
      newErrors.precoCusto = 'Valor inválido';
    }
    if (!form.precoVenda.trim()) {
      newErrors.precoVenda = 'Preço de venda é obrigatório';
    } else if (isNaN(parseFloat(form.precoVenda.replace(',', '.')))) {
      newErrors.precoVenda = 'Valor inválido';
    }
    if (!form.quantidadeEstoque.trim()) {
      newErrors.quantidadeEstoque = 'Quantidade é obrigatória';
    } else if (isNaN(parseInt(form.quantidadeEstoque, 10))) {
      newErrors.quantidadeEstoque = 'Valor inválido';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    const precoCusto = parseFloat(form.precoCusto.replace(',', '.'));
    const precoVenda = parseFloat(form.precoVenda.replace(',', '.'));
    const quantidade = parseInt(form.quantidadeEstoque, 10);
    const margemLucro = (((precoVenda - precoCusto) / precoCusto) * 100).toFixed(2);
    const valorTotalEstoque = (precoVenda * quantidade).toFixed(2);

    const payload = {
      nomeProduto: form.nomeProduto.trim(),
      categoria: form.categoria,
      precoCusto: precoCusto,
      precoVenda: precoVenda,
      quantidadeEstoque: quantidade,
      linkImagem: form.linkImagem.trim(),
      margemLucro: parseFloat(margemLucro),
      valorTotalEstoque: parseFloat(valorTotalEstoque),
      dataCadastro: new Date().toISOString(),
    };

    setLoading(true);
    try {
      await axios.post(WEBHOOK_URL, payload, {
        headers: { 'Content-Type': 'text/plain' },
      });
      Alert.alert(
        '✅ Produto Cadastrado!',
        `"${payload.nomeProduto}" foi adicionado ao estoque com sucesso.`,
        [{ text: 'OK', onPress: () => setForm(INITIAL_FORM) }]
      );
    } catch (error) {
      Alert.alert(
        '❌ Erro ao Enviar',
        'Verifique sua conexão e a URL do Webhook.\n\n' + (error.message || ''),
        [{ text: 'Tentar Novamente' }]
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerAccent} />
            <Text style={styles.headerLabel}>GESTÃO DE ESTOQUE</Text>
            <Text style={styles.headerTitle}>Novo Produto</Text>
            <Text style={styles.headerSub}>Preencha os dados abaixo para cadastrar</Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            {/* Nome do Produto */}
            <Field label="Nome do Produto" required error={errors.nomeProduto}>
              <TextInput
                style={[styles.input, errors.nomeProduto && styles.inputError]}
                placeholder="Ex: Camiseta Polo Masculina"
                placeholderTextColor={COLORS.placeholder}
                value={form.nomeProduto}
                onChangeText={v => updateField('nomeProduto', v)}
                returnKeyType="next"
              />
            </Field>

            {/* Categoria Dropdown */}
            <Field label="Categoria" required error={errors.categoria}>
              <TouchableOpacity
                style={[styles.input, styles.dropdownTrigger, errors.categoria && styles.inputError]}
                onPress={() => setCategoriaOpen(!categoriaOpen)}
                activeOpacity={0.8}
              >
                <Text style={form.categoria ? styles.dropdownValue : styles.dropdownPlaceholder}>
                  {form.categoria || 'Selecione uma categoria'}
                </Text>
                <Text style={styles.dropdownArrow}>{categoriaOpen ? '▲' : '▼'}</Text>
              </TouchableOpacity>
              {categoriaOpen && (
                <View style={styles.dropdownList}>
                  {CATEGORIAS.map((cat, i) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.dropdownItem,
                        i === CATEGORIAS.length - 1 && styles.dropdownItemLast,
                        form.categoria === cat && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        updateField('categoria', cat);
                        setCategoriaOpen(false);
                      }}
                    >
                      <Text style={[
                        styles.dropdownItemText,
                        form.categoria === cat && styles.dropdownItemTextActive,
                      ]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </Field>

            {/* Preços em linha */}
            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Field label="Preço de Custo (R$)" required error={errors.precoCusto}>
                  <TextInput
                    style={[styles.input, errors.precoCusto && styles.inputError]}
                    placeholder="0,00"
                    placeholderTextColor={COLORS.placeholder}
                    value={form.precoCusto}
                    onChangeText={v => updateField('precoCusto', v)}
                    keyboardType="decimal-pad"
                  />
                </Field>
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Field label="Preço de Venda (R$)" required error={errors.precoVenda}>
                  <TextInput
                    style={[styles.input, errors.precoVenda && styles.inputError]}
                    placeholder="0,00"
                    placeholderTextColor={COLORS.placeholder}
                    value={form.precoVenda}
                    onChangeText={v => updateField('precoVenda', v)}
                    keyboardType="decimal-pad"
                  />
                </Field>
              </View>
            </View>

            {/* Quantidade */}
            <Field label="Quantidade em Estoque" required error={errors.quantidadeEstoque}>
              <TextInput
                style={[styles.input, errors.quantidadeEstoque && styles.inputError]}
                placeholder="Ex: 100"
                placeholderTextColor={COLORS.placeholder}
                value={form.quantidadeEstoque}
                onChangeText={v => updateField('quantidadeEstoque', v)}
                keyboardType="number-pad"
              />
            </Field>

            {/* Link da Imagem */}
            <Field label="Link da Imagem" error={errors.linkImagem}>
              <TextInput
                style={[styles.input, errors.linkImagem && styles.inputError]}
                placeholder="https://exemplo.com/imagem.jpg"
                placeholderTextColor={COLORS.placeholder}
                value={form.linkImagem}
                onChangeText={v => updateField('linkImagem', v)}
                keyboardType="url"
                autoCapitalize="none"
              />
            </Field>

            {/* Preview de margem */}
            {form.precoCusto && form.precoVenda && (
              <MargemPreview custo={form.precoCusto} venda={form.precoVenda} />
            )}

            {/* Botão */}
            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.buttonText}>Cadastrar Produto</Text>
                  <Text style={styles.buttonIcon}>→</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setForm(INITIAL_FORM)} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>Limpar formulário</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.footer}>Dados enviados para Google Sheets · Powered by Expo</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ─── Componentes auxiliares ───────────────────────────────────

function Field({ label, required, error, children }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>
      {children}
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

function MargemPreview({ custo, venda }) {
  const c = parseFloat(custo.replace(',', '.'));
  const v = parseFloat(venda.replace(',', '.'));
  if (isNaN(c) || isNaN(v) || c === 0) return null;
  const margem = (((v - c) / c) * 100).toFixed(1);
  const positivo = v >= c;
  return (
    <View style={[styles.margemBox, positivo ? styles.margemPos : styles.margemNeg]}>
      <Text style={styles.margemLabel}>Margem de Lucro Estimada</Text>
      <Text style={[styles.margemValue, { color: positivo ? COLORS.green : COLORS.red }]}>
        {positivo ? '+' : ''}{margem}%
      </Text>
    </View>
  );
}

// ─── Tema de Cores ────────────────────────────────────────────

const COLORS = {
  bg: '#0D0F14',
  card: '#161B27',
  border: '#252D3D',
  borderFocus: '#3D7BFF',
  accent: '#3D7BFF',
  accentDark: '#1A3A8F',
  text: '#E8EDF5',
  textMuted: '#8896AB',
  placeholder: '#3D4D63',
  error: '#FF4D6A',
  green: '#2ECC71',
  red: '#FF4D6A',
};

// ─── Estilos ──────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    paddingBottom: 48,
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 48,
    paddingBottom: 32,
    paddingHorizontal: 24,
    position: 'relative',
  },
  headerAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: COLORS.accent,
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 3,
    color: COLORS.accent,
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 6,
  },
  headerSub: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  card: {
    marginHorizontal: 16,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  field: {
    marginBottom: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 8,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  required: {
    color: COLORS.accent,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: COLORS.text,
  },
  inputError: {
    borderColor: COLORS.error,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 5,
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownValue: {
    color: COLORS.text,
    fontSize: 15,
  },
  dropdownPlaceholder: {
    color: COLORS.placeholder,
    fontSize: 15,
  },
  dropdownArrow: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  dropdownList: {
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.borderFocus,
    borderRadius: 12,
    marginTop: 4,
    overflow: 'hidden',
    zIndex: 999,
  },
  dropdownItem: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dropdownItemLast: {
    borderBottomWidth: 0,
  },
  dropdownItemActive: {
    backgroundColor: COLORS.accentDark,
  },
  dropdownItemText: {
    color: COLORS.textMuted,
    fontSize: 15,
  },
  dropdownItemTextActive: {
    color: COLORS.text,
    fontWeight: '600',
  },
  margemBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 20,
    borderWidth: 1,
  },
  margemPos: {
    backgroundColor: 'rgba(46,204,113,0.07)',
    borderColor: 'rgba(46,204,113,0.25)',
  },
  margemNeg: {
    backgroundColor: 'rgba(255,77,106,0.07)',
    borderColor: 'rgba(255,77,106,0.25)',
  },
  margemLabel: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  margemValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  button: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  buttonIcon: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  clearBtn: {
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 6,
  },
  clearBtnText: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  footer: {
    textAlign: 'center',
    color: COLORS.placeholder,
    fontSize: 12,
    marginTop: 24,
    letterSpacing: 0.3,
  },
});
