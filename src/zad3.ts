type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

interface EndpointConfig {
    path: string;
    method: HttpMethod;
    permissions?: string[];
    rateLimit?: number;
    deprecated?: boolean;
    description?: string;
}


const endpointRegistry: Map<string, EndpointConfig & { controller: string; handler: string }> = new Map();


const rolePermissions: { [role: string]: string[] } = {
    admin: ['read', 'write', 'delete', 'manage_users', 'view_stats'],
    user: ['read', 'write'],
    guest: ['read']
};

function Endpoint(config: EndpointConfig) {
    return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {

        if (!config.path || !config.path.startsWith('/')) {
            throw new Error(`Niepoprawna ścieżka: ${config.path}`);
        }
        if (!config.method) {
            throw new Error(`Brak metody HTTP dla ${config.path}`);
        }


        const key = `${config.method} ${config.path}`;
        endpointRegistry.set(key, {
            ...config,
            controller: target.constructor.name,
            handler: propertyKey
        });


        const originalMethod = descriptor.value;

        descriptor.value = function (...args: any[]) {
            if (config.deprecated) {
                console.warn(`⚠️ DEPRECATED: ${config.method} ${config.path}`);
            }

            return originalMethod.apply(this, args);
        };

        return descriptor;
    };
}


class BaseController {
    hasPermission(userRole: string, requiredPermissions?: string[]): boolean {
        if (!requiredPermissions || requiredPermissions.length === 0) {
            return true;
        }

        const userPerms = rolePermissions[userRole] || [];
        return requiredPermissions.every(perm => userPerms.includes(perm));
    }


    executeEndpoint(method: HttpMethod, path: string, userRole: string): string {
        const key = `${method} ${path}`;
        const endpoint = endpointRegistry.get(key);

        if (!endpoint) {
            return `❌ 404: Endpoint nie znaleziony`;
        }

        if (!this.hasPermission(userRole, endpoint.permissions)) {
            return `❌ 403: Brak uprawnień (wymagane: ${endpoint.permissions?.join(', ')})`;
        }

        return `✅ 200: Wykonano ${endpoint.handler}`;
    }
}


class UserController extends BaseController {
    @Endpoint({
        path: '/users/profile',
        method: 'GET',
        permissions: ['read'],
        description: 'Pobiera profil użytkownika'
    })
    getProfile() {
        return { name: 'Jan', email: 'jan@test.pl' };
    }

    @Endpoint({
        path: '/users/profile',
        method: 'PUT',
        permissions: ['write'],
        rateLimit: 10,
        description: 'Aktualizuje profil użytkownika'
    })
    updateProfile(data: any) {
        return { success: true };
    }

    @Endpoint({
        path: '/users/password',
        method: 'POST',
        permissions: ['write'],
        rateLimit: 3,
        description: 'Zmienia hasło użytkownika'
    })
    changePassword() {
        return { success: true };
    }
}

class AdminController extends BaseController {
    @Endpoint({
        path: '/admin/users',
        method: 'GET',
        permissions: ['manage_users'],
        description: 'Lista wszystkich użytkowników'
    })
    getAllUsers() {
        return [{ id: 1, name: 'Jan' }];
    }

    @Endpoint({
        path: '/admin/users',
        method: 'DELETE',
        permissions: ['manage_users', 'delete'],
        rateLimit: 5,
        description: 'Usuwa użytkownika'
    })
    deleteUser(id: number) {
        return { deleted: id };
    }

    @Endpoint({
        path: '/admin/stats',
        method: 'GET',
        permissions: ['view_stats'],
        description: 'Statystyki systemu'
    })
    getStats() {
        return { users: 100, requests: 5000 };
    }
}

class PublicController extends BaseController {
    @Endpoint({
        path: '/public/health',
        method: 'GET',
        description: 'Status serwera'
    })
    healthCheck() {
        return { status: 'ok' };
    }

    @Endpoint({
        path: '/public/version',
        method: 'GET',
        deprecated: true,
        description: 'Wersja API (użyj /public/info)'
    })
    getVersion() {
        return { version: '1.0.0' };
    }

    @Endpoint({
        path: '/public/info',
        method: 'GET',
        description: 'Informacje o API'
    })
    getInfo() {
        return { version: '2.0.0', name: 'MyAPI' };
    }
}


function generateApiDoc(): string {
    let doc = '# 📚 API DOCUMENTATION\n';
    doc += '='.repeat(50) + '\n\n';


    const byController: { [key: string]: any[] } = {};

    endpointRegistry.forEach((config, key) => {
        if (!byController[config.controller]) {
            byController[config.controller] = [];
        }
        byController[config.controller].push({ key, ...config });
    });

    for (const [controller, endpoints] of Object.entries(byController)) {
        doc += `## ${controller}\n`;
        doc += '-'.repeat(30) + '\n';

        for (const ep of endpoints) {
            const deprecated = ep.deprecated ? ' ⚠️ DEPRECATED' : '';
            doc += `\n### ${ep.method} ${ep.path}${deprecated}\n`;
            doc += `Opis: ${ep.description || 'Brak opisu'}\n`;
            doc += `Handler: ${ep.handler}\n`;

            if (ep.permissions?.length) {
                doc += `Uprawnienia: ${ep.permissions.join(', ')}\n`;
            } else {
                doc += `Uprawnienia: publiczny\n`;
            }

            if (ep.rateLimit) {
                doc += `Rate limit: ${ep.rateLimit} req/min\n`;
            }
        }
        doc += '\n';
    }

    return doc;
}


console.log('=== TESTY SYSTEMU API ===\n');


const userCtrl = new UserController();
const adminCtrl = new AdminController();
const publicCtrl = new PublicController();


console.log('--- Test uprawnień ---');
console.log('Admin -> /admin/users:', adminCtrl.executeEndpoint('GET', '/admin/users', 'admin'));
console.log('User -> /admin/users:', adminCtrl.executeEndpoint('GET', '/admin/users', 'user'));
console.log('Guest -> /users/profile:', userCtrl.executeEndpoint('GET', '/users/profile', 'guest'));
console.log('Guest -> /users/profile PUT:', userCtrl.executeEndpoint('PUT', '/users/profile', 'guest'));


console.log('\n--- Test publicznych endpointów ---');
console.log('Guest -> /public/health:', publicCtrl.executeEndpoint('GET', '/public/health', 'guest'));


console.log('\n--- Test deprecated ---');
publicCtrl.getVersion();


console.log('\n--- Test 404 ---');
console.log('GET /nieistnieje:', userCtrl.executeEndpoint('GET', '/nieistnieje', 'admin'));


console.log('\n' + generateApiDoc());


console.log('=== ROZSZERZENIE O RATE LIMITING ===');
console.log(`


Implementacja middleware dla rate limiting:

// Przechowywanie liczników requestów
const requestCounts: Map<string, { count: number; resetTime: number }> = new Map();

function rateLimitMiddleware(endpoint: EndpointConfig, userId: string): boolean {
  if (!endpoint.rateLimit) return true;

  const key = \`\${userId}:\${endpoint.path}\`;
  const now = Date.now();
  const record = requestCounts.get(key);

  if (!record || now > record.resetTime) {
    // Nowy okres - resetuj licznik
    requestCounts.set(key, { count: 1, resetTime: now + 60000 });
    return true;
  }

  if (record.count >= endpoint.rateLimit) {
    return false; // Limit przekroczony
  }

  record.count++;
  return true;
}

// Użycie w executeEndpoint:
if (!rateLimitMiddleware(endpoint, userId)) {
  return '❌ 429: Too Many Requests';
}
\`\`\`
`);