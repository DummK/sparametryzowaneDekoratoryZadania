type levels = 'debug' | 'info' | 'warn' | 'error';

function LogLevel(level: levels) {
    return (constructor: Function) => {
        constructor.prototype.logLevel = level;

        constructor.prototype.shouldLog = function (): boolean {
            return this.logLevel !== 'error';
        }
    }
}







@LogLevel('debug')
class DatabaseService {
    connect() {
    }
}

@LogLevel('error')
class UserService {
    createUser(name: string) {
    }
}

const database = new DatabaseService() as any;

console.log(database.shouldLog());