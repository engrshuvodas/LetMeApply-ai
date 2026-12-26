import './form-history.css'

export function historyPanel(job, esc, stamp, cmd) {
  const steps = job.formSteps || []
  return `<section class="form-history">
    <div class="step-heading"><strong>Form history · ${steps.length}</strong>
      ${cmd('steps:' + job.id, 'Add steps', 'plus')}</div>
    ${
      steps.length
        ? steps
            .map(
              (step, index) => `
      <details open>
        <summary>${index + 1}. ${esc(step.title)}</summary>
        <small>Recorded ${esc(stamp(step.recordedAt))}</small>
        ${step.url ? `<a href="${esc(step.url)}" target="_blank" rel="noopener noreferrer">${esc(step.url)} ↗</a>` : ''}
        ${step.action ? `<p class="pre">${esc(step.action)}</p>` : ''}
        <ol>${step.fields
          .map(
            (field) => `<li>
          <div class="pre"><b>${esc(field.label)}</b></div>
          ${field.type ? `<small>${esc(field.type)}</small>` : ''}
          <div class="pre answer">${field.value === '' ? '<em>Left blank</em>' : esc(field.value)}</div>
        </li>`,
          )
          .join('')}</ol>
        ${step.result ? `<strong>Result</strong><p class="pre">${esc(step.result)}</p>` : ''}
      </details>`,
            )
            .join('')
        : '<p>No steps recorded yet. Add how you found the form and what you entered on each page.</p>'
    }
  </section>`
}

export const stepEditor = `<section class="wide step-editor">
  <strong>Form history</strong>
  <p>Start with the search and links you followed. Add each page in order. Copy the original questions and answers, including any fields left blank. For uploads, record only the filename. Omit passwords, codes and private links.</p>
  <div class="pages"></div>
  <button type="button" class="minor" data-step="page">+ Add step</button>
</section>`

const page = `<fieldset class="form-page">
  <legend>Step</legend>
  <label>Page or section *<input required maxlength="2000" data-key="title" placeholder="e.g. Search results or Screening"></label>
  <label>Page link<input type="url" maxlength="2000" data-key="url" placeholder="https://"></label>
  <label>How you got here<textarea data-key="action" maxlength="20000" placeholder="Search terms, filters, links and buttons"></textarea></label>
  <div class="questions"></div>
  <button type="button" class="minor" data-step="field">+ Add field</button>
  <label>Result<textarea data-key="result" maxlength="20000" placeholder="What happened next, including any error or confirmation"></textarea></label>
  <button type="button" data-step="remove-page">Remove step</button>
</fieldset>`
const question = `<fieldset class="form-question">
  <legend>Field</legend>
  <label>Original question or label *<textarea required maxlength="2000" data-key="label"></textarea></label>
  <label>Field type<input data-key="type" maxlength="80" placeholder="Text, checkbox, upload…"></label>
  <label>Exact answer<textarea data-key="value" maxlength="20000" placeholder="Leave empty if unanswered"></textarea></label>
  <button type="button" data-step="remove-field">Remove field</button>
</fieldset>`

export function bindSteps(form, required) {
  const root = form.querySelector('.step-editor')
  if (!root) return
  const pages = root.querySelector('.pages')
  function add(container, html) {
    container.insertAdjacentHTML('beforeend', html)
    container.lastElementChild.querySelector('[data-key]').focus()
  }
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-step]')
    if (!button) return
    const section = button.closest('.form-page')
    switch (button.dataset.step) {
      case 'page':
        add(pages, page)
        break
      case 'field':
        add(section.querySelector('.questions'), question)
        break
      case 'remove-field':
        button.closest('.form-question').remove()
        break
      case 'remove-page':
        section.remove()
        break
    }
  })
  if (required) add(pages, page)
}

export function readSteps(form) {
  const read = (element) =>
    Object.fromEntries(
      [...element.querySelectorAll(':scope > label > [data-key]')].map(
        (input) => [input.dataset.key, input.value],
      ),
    )
  return [...form.querySelectorAll('.form-page')].map((section) => ({
    ...read(section),
    fields: [...section.querySelectorAll('.form-question')].map(read),
  }))
}
