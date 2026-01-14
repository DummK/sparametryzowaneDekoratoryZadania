// 1. Interfejs ValidationRules
interface ValidationRules {
    required: string[];
    minLength?: { [field: string]: number };
    patterns?: { [field: string]: RegExp };
}

// 2. Dekorator @Validate - prosta wersja
function Validate(rules: ValidationRules) {
    return (constructor: Function) => {
        constructor.prototype.errors = [];

        constructor.prototype.validate = function (): boolean {
            this.errors = [];

            // Sprawdź wymagane pola
            for (const field of rules.required) {
                if (!this[field]) {
                    this.errors.push(`Pole ${field} jest wymagane`);
                }
            }

            // Sprawdź minLength
            if (rules.minLength) {
                for (const [field, min] of Object.entries(rules.minLength)) {
                    if (this[field] && this[field].length < min) {
                        this.errors.push(`Pole ${field} musi mieć min. ${min} znaków`);
                    }
                }
            }

            // Sprawdź patterns
            if (rules.patterns) {
                for (const [field, pattern] of Object.entries(rules.patterns)) {
                    if (this[field] && !pattern.test(this[field])) {
                        this.errors.push(`Pole ${field} ma nieprawidłowy format`);
                    }
                }
            }

            return this.errors.length === 0;
        };

        constructor.prototype.getErrors = function (): string[] {
            return this.errors;
        };
    };
}

// 3. Klasy z dekoratorem
@Validate({
    required: ['username', 'password'],
    minLength: { username: 3, password: 6 }
})
class LoginForm {
    constructor(public username: string, public password: string) {}
}

@Validate({
    required: ['username', 'password', 'email'],
    minLength: { username: 3, password: 8 },
    patterns: { email: /^[\w.-]+@[\w.-]+\.\w+$/ }
})
class RegistrationForm {
    constructor(
        public username: string,
        public password: string,
        public email: string
    ) {}
}

console.log('=== TEST LOGIN FORM ===');

const login1 = new LoginForm('ab', '123') as any;
console.log('Valid:', login1.validate());
console.log('Błędy:', login1.getErrors());

const login2 = new LoginForm('jan', 'haslo123') as any;
console.log('Valid:', login2.validate());
console.log('Błędy:', login2.getErrors());

console.log('\n=== TEST REGISTRATION FORM ===');

const reg1 = new RegistrationForm('', 'pass', 'zly-email') as any;
console.log('Valid:', reg1.validate());
console.log('Błędy:', reg1.getErrors());

const reg2 = new RegistrationForm('anna', 'bezpieczne123', 'anna@test.pl') as any;
console.log('Valid:', reg2.validate());
console.log('Błędy:', reg2.getErrors());