/**
 * One text field in a sheet (product.md §4: line note, invoice note, explanation edit). Keeps its own draft; Save
 * hands the trimmed text back. Closing with changes asks "Discard changes?" (Sheet `dirty`).
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { t } from '@/i18n';
import { Button, Sheet, TextField } from '@/ui';

export function TextSheet({
  visible,
  title,
  subtitle,
  label,
  help,
  initial,
  maxLength,
  readOnly,
  privacy,
  onSave,
  onClose,
  extra,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  label: string;
  help?: string;
  initial: string;
  maxLength?: number;
  readOnly?: boolean;
  privacy?: boolean;
  onSave: (text: string) => void;
  onClose: () => void;
  /** Under the field (e.g. "Open job"). */
  extra?: ReactNode;
}) {
  return visible ? (
    <Body
      title={title}
      subtitle={subtitle}
      label={label}
      help={help}
      initial={initial}
      maxLength={maxLength}
      readOnly={readOnly}
      privacy={privacy}
      onSave={onSave}
      onClose={onClose}
      extra={extra}
    />
  ) : null;
}

/** Mounted only while open, so each opening starts from `initial`. */
function Body(props: Omit<Parameters<typeof TextSheet>[0], 'visible'>) {
  const [text, setText] = useState(props.initial);
  const dirty = !props.readOnly && text.trim() !== props.initial.trim();
  return (
    <Sheet
      visible
      dirty={dirty}
      onClose={props.onClose}
      title={props.title}
      subtitle={props.subtitle}
      revealToEnd={!!props.extra}
      footer={
        props.readOnly ? undefined : <Button label={t('common:actions.save')} block onPress={() => props.onSave(text.trim())} disabled={!dirty} />
      }
    >
      <View style={{ gap: 16 }}>
        <TextField
          label={props.label}
          value={text}
          onChangeText={setText}
          multiline
          help={props.help}
          privacy={props.privacy}
          maxLength={props.maxLength}
          showCount={!!props.maxLength}
          disabled={props.readOnly}
          autoFocus={!props.readOnly}
        />
        {props.extra}
      </View>
    </Sheet>
  );
}
