/* Small, optional preview of one Stopped: Both Sides interaction.
 * Local state only; no tracking, network calls or persistence.
 */
(() => {
  'use strict';
  const panel = document.getElementById('perspective-peek');
  if (!panel) return;
  const roles = Array.from(panel.querySelectorAll('[data-peek-role]'));
  const responses = Array.from(panel.querySelectorAll('[data-peek-choice]'));
  const controls = panel.querySelector('[data-peek-roles]');
  const responseGroup = panel.querySelector('[data-peek-choices]');
  const roleLabel = panel.querySelector('[data-peek-label]');
  const question = panel.querySelector('[data-peek-question]');
  const feedback = panel.querySelector('[data-peek-feedback]');
  const reset = panel.querySelector('[data-peek-reset]');
  if (roles.length !== 2 || responses.length !== 2 || !controls || !responseGroup || !roleLabel || !question || !feedback || !reset) return;

  const views = {
    public: {
      label: 'Member of the public', question: 'What would you say first?',
      options: [
        ['Ask why you are being stopped and whether you are free to leave.',
         'This asks for the purpose and status of the encounter without assuming that the conversation is compulsory.'],
        ['Choose to tell the Garda where you are going.',
         'You can choose to answer, but that alone does not clarify whether there is an obligation to remain.']
      ]
    },
    garda: {
      label: 'Garda', question: 'How would you make the enquiry clear?',
      options: [
        ['Explain the purpose and whether the enquiry is voluntary.',
         'This helps distinguish a voluntary conversation from an encounter involving specific legal powers.'],
        ['Leave the purpose and status of the enquiry unclear.',
         'Ambiguity can make a voluntary request feel compulsory. The full resource explains the relevant context.']
      ]
    }
  };
  let role = 'public';
  const answers = { public: null, garda: null };
  function render() {
    const view = views[role];
    panel.dataset.peekRole = role;
    roles.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.peekRole === role)));
    roleLabel.textContent = view.label;
    question.textContent = view.question;
    responses.forEach((button, index) => {
      button.textContent = view.options[index][0];
      button.setAttribute('aria-pressed', String(answers[role] === index));
    });
    const chosen = answers[role];
    feedback.hidden = chosen === null;
    feedback.textContent = chosen === null ? '' : view.options[chosen][1];
  }
  controls.hidden = false;
  responseGroup.hidden = false;
  reset.hidden = false;
  roles.forEach(button => button.addEventListener('click', () => {
    role = button.dataset.peekRole;
    render();
  }));
  responses.forEach((button, index) => button.addEventListener('click', () => {
    answers[role] = index;
    render();
  }));
  reset.addEventListener('click', () => {
    role = 'public';
    answers.public = null;
    answers.garda = null;
    render();
    roles[0].focus({ preventScroll: true });
  });
  render();
})();
